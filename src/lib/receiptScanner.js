import { Capacitor } from '@capacitor/core';
import { generateId } from '../data/storage.js';
import { EXPENSE_CATEGORIES } from '../data/constants.js';
import { calculateItemizedSplit } from './splitEngine.js';
import { supabase } from '../data/supabaseClient.js';

const LOCAL_GEMINI_KEY_STORAGE = 'splitlkr_gemini_key_v1';
const VALID_CATEGORIES = new Set(EXPENSE_CATEGORIES.map((c) => c.id));
// Inside the Android APK (`https://localhost`), route API calls to the live Vercel backend
const API_BASE = Capacitor.isNativePlatform() ? 'https://splitlkr.vercel.app' : '';

export function getSavedGeminiKey() {
  try {
    return localStorage.getItem(LOCAL_GEMINI_KEY_STORAGE) || '';
  } catch {
    return '';
  }
}

export function saveGeminiKey(key) {
  try {
    const clean = (key || '').trim();
    if (clean) localStorage.setItem(LOCAL_GEMINI_KEY_STORAGE, clean);
    else localStorage.removeItem(LOCAL_GEMINI_KEY_STORAGE);
  } catch {
    // ignore storage errors
  }
}

/**
 * Resize a receipt image into:
 * - `scanDataUrl`: crisp 1400px JPEG for high-accuracy Gemini Vision OCR (well under 4.5MB limit)
 * - `thumbDataUrl`: lightweight 800px JPEG for attaching to the saved expense
 */
export function prepareReceiptForScan(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const renderAt = (maxWidth, quality) => {
          const scale = Math.min(1, maxWidth / Math.max(img.width, img.height));
          const canvas = document.createElement('canvas');
          canvas.width = Math.round(img.width * scale);
          canvas.height = Math.round(img.height * scale);
          const ctx = canvas.getContext('2d');
          // Mild contrast boost helps faded Sri Lankan thermal receipts
          ctx.filter = 'contrast(1.06)';
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          return canvas.toDataURL('image/jpeg', quality);
        };

        resolve({
          scanDataUrl: renderAt(1400, 0.86),
          thumbDataUrl: renderAt(800, 0.72),
          mimeType: 'image/jpeg',
        });
      };
      img.onerror = () => reject(new Error('Could not read image file.'));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('Failed to load selected file.'));
    reader.readAsDataURL(file);
  });
}

/**
 * Check whether the deployed Vercel server already has GEMINI_API_KEY configured.
 */
export async function checkScannerServerStatus() {
  try {
    const res = await fetch(`${API_BASE}/api/scan-receipt`, { method: 'GET' });
    if (!res.ok) return { available: false, configured: false };
    const data = await res.json();
    return {
      available: true,
      configured: Boolean(data.configured),
      requiresAuth: Boolean(data.requiresAuth),
      dailyLimit: Number(data.dailyLimit) || 15,
      model: data.model || 'gemini-3.5-flash-lite',
    };
  } catch {
    return { available: false, configured: false };
  }
}

/**
 * Send optimized receipt image to our protected `/api/scan-receipt` Vercel Function.
 * Automatically attaches the signed-in user's Supabase JWT for auth & daily quota tracking.
 */
export async function scanReceiptWithGemini(scanDataUrl, { personalApiKey = '' } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  const key = (personalApiKey || getSavedGeminiKey()).trim();
  if (key) {
    headers['x-gemini-api-key'] = key;
  } else if (supabase) {
    const { data: sessionData } = await supabase.auth.getSession();
    const token = sessionData?.session?.access_token;
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
  }

  const res = await fetch(`${API_BASE}/api/scan-receipt`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      imageBase64: scanDataUrl,
      mimeType: 'image/jpeg',
    }),
  });

  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    throw new Error(
      'Receipt scanner is only available on the live deployed app (or via `vercel dev`).'
    );
  }

  const data = await res.json();
  if (!res.ok) {
    const err = new Error(data.error || 'Failed to scan receipt.');
    err.code = data.code;
    err.quota = data.quota;
    throw err;
  }

  return { result: data.result, quota: data.quota || null };
}

/**
 * Normalize & validate Gemini's structured receipt JSON into SplitLKR's exact form state,
 * plus calculate whether the extracted items + charges match the printed grand total.
 */
export function normalizeScannedReceipt(raw, defaultMemberIds = []) {
  const safeItems = (Array.isArray(raw?.items) ? raw.items : [])
    .map((it) => {
      const amt = Math.round((Number(it?.amount) || 0) * 100) / 100;
      const name = String(it?.name || '').trim();
      return {
        id: generateId('item'),
        name: name || 'Receipt Item',
        amount: amt > 0 ? String(amt) : '',
        assignedTo: [...defaultMemberIds],
      };
    })
    .filter((it) => Number(it.amount) > 0);

  const category = VALID_CATEGORIES.has(raw?.category) ? raw.category : 'food';
  const serviceChargePercent = Math.max(
    0,
    Math.min(30, Math.round((Number(raw?.serviceChargePercent) || 0) * 100) / 100)
  );
  const taxPercent = Math.max(
    0,
    Math.min(30, Math.round((Number(raw?.taxPercent) || 0) * 100) / 100)
  );

  // Validate YYYY-MM-DD date if provided
  const rawDate = String(raw?.date || '').trim();
  const date = /^\d{4}-\d{2}-\d{2}$/.test(rawDate) ? rawDate : '';

  const printedTotal = Math.round((Number(raw?.printedTotal) || 0) * 100) / 100;

  // Compare computed itemized total against printed grand total
  let computedTotal = 0;
  if (safeItems.length > 0 && defaultMemberIds.length > 0) {
    const calc = calculateItemizedSplit({
      items: safeItems,
      serviceChargePercent,
      taxPercent,
    });
    computedTotal = calc.total || 0;
  }

  const totalDiff =
    printedTotal > 0 ? Math.round((computedTotal - printedTotal) * 100) / 100 : 0;

  return {
    merchant: String(raw?.merchant || '').trim() || 'Scanned Bill',
    date,
    category,
    currency: String(raw?.currency || 'LKR').toUpperCase(),
    items: safeItems,
    serviceChargePercent,
    taxPercent,
    printedTotal,
    computedTotal,
    totalDiff,
    isExactMatch: printedTotal > 0 && Math.abs(totalDiff) <= 2,
    confidence: ['high', 'medium', 'low'].includes(raw?.confidence) ? raw.confidence : 'medium',
    notes: String(raw?.notes || '').trim(),
  };
}

/**
 * Sample Sri Lankan bills so users can test the AI itemized flow anytime in 1 tap.
 */
export const SAMPLE_RECEIPT_SCANS = [
  {
    label: 'Café Chill Dinner (10% SC)',
    raw: {
      merchant: 'Café Chill — Ella',
      date: new Date().toISOString().slice(0, 10),
      category: 'food',
      currency: 'LKR',
      items: [
        { name: 'Cheese Kottu (x2)', quantity: 2, amount: 3600 },
        { name: 'Wood-Fired Margherita Pizza', quantity: 1, amount: 3400 },
        { name: 'Chicken Lamprais (x2)', quantity: 2, amount: 3200 },
        { name: 'Passion Fruit Mojito (x2)', quantity: 2, amount: 1800 },
      ],
      subtotal: 12000,
      serviceChargePercent: 10,
      taxPercent: 0,
      printedTotal: 13200,
      confidence: 'high',
      notes: 'Sample Sri Lankan restaurant bill with 10% Service Charge.',
    },
  },
  {
    label: 'Keells Super Groceries',
    raw: {
      merchant: 'Keells Super — Colombo',
      date: new Date().toISOString().slice(0, 10),
      category: 'groceries',
      currency: 'LKR',
      items: [
        { name: 'Samba Rice 5kg', quantity: 1, amount: 1250 },
        { name: 'Anchor Milk Powder 400g', quantity: 1, amount: 1080 },
        { name: 'Farm Eggs (10 Pack)', quantity: 1, amount: 520 },
        { name: 'Chicken Drumsticks 1kg', quantity: 1, amount: 1650 },
        { name: 'Sunlight Dishwash + Sponges', quantity: 1, amount: 640 },
      ],
      subtotal: 5140,
      serviceChargePercent: 0,
      taxPercent: 0,
      printedTotal: 5140,
      confidence: 'high',
      notes: 'Sample boarding-house weekly supermarket receipt.',
    },
  },
];
