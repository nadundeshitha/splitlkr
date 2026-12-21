import { metric } from '@vercel/functions';

const GEMINI_MODEL = process.env.GEMINI_MODEL?.trim() || 'gemini-3.5-flash-lite';
const GEMINI_ENDPOINT = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`;
const DAILY_SCAN_LIMIT = Math.max(1, Number(process.env.DAILY_SCAN_LIMIT) || 15);
const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

const RECEIPT_SCHEMA = {
  type: 'OBJECT',
  properties: {
    merchant: {
      type: 'STRING',
      description: 'Restaurant, cafe, supermarket, hotel, or store name from the receipt header.',
    },
    date: {
      type: 'STRING',
      description: 'Receipt date in YYYY-MM-DD format if clearly printed, otherwise empty string.',
    },
    category: {
      type: 'STRING',
      enum: ['food', 'transport', 'stay', 'groceries', 'utilities', 'entertainment', 'general'],
      description: 'Best matching expense category for this receipt.',
    },
    currency: {
      type: 'STRING',
      description: 'Detected 3-letter currency code (usually LKR for Sri Lankan receipts).',
    },
    items: {
      type: 'ARRAY',
      description: 'Individual purchased line items. Exclude subtotals, tax lines, service charge, and payment tender/change lines.',
      items: {
        type: 'OBJECT',
        properties: {
          name: {
            type: 'STRING',
            description: 'Clean readable item name. Include quantity like "Cheese Kottu (x2)" if qty > 1.',
          },
          quantity: {
            type: 'NUMBER',
            description: 'Quantity of this item (default 1).',
          },
          amount: {
            type: 'NUMBER',
            description: 'Total line price for this line item (unit price * quantity, after any item-level discount).',
          },
        },
        required: ['name', 'amount'],
      },
    },
    subtotal: {
      type: 'NUMBER',
      description: 'Sum of items before service charge and taxes.',
    },
    serviceChargePercent: {
      type: 'NUMBER',
      description: 'Service charge percentage (e.g., 10 for 10% SC). If only a rupee amount is printed, calculate (serviceChargeAmount / subtotal) * 100 rounded to 2 decimals. 0 if none.',
    },
    taxPercent: {
      type: 'NUMBER',
      description: 'Combined tax percentage (VAT, SSCL, TDL, GST) applied on (subtotal + service charge). If only rupee tax amounts are printed, calculate (totalTaxAmount / (subtotal + serviceChargeAmount)) * 100 rounded to 2 decimals. 0 if none.',
    },
    printedTotal: {
      type: 'NUMBER',
      description: 'Final grand total / net payable amount printed at the bottom of the receipt.',
    },
    confidence: {
      type: 'STRING',
      enum: ['high', 'medium', 'low'],
      description: 'Overall confidence in the OCR reading based on photo clarity.',
    },
    notes: {
      type: 'STRING',
      description: 'Short helpful note about discounts, rounding, or unclear lines if any.',
    },
  },
  required: ['merchant', 'category', 'items', 'printedTotal', 'serviceChargePercent', 'taxPercent', 'confidence'],
};

const SYSTEM_PROMPT = `You are an expert receipt and bill OCR parser specialized in Sri Lankan receipts (LKR / Rs.) as well as international receipts.

Carefully inspect the uploaded receipt photo and extract every purchased item accurately:
1. Extract ONLY actual purchased products/dishes/services into "items". NEVER include Subtotal, Service Charge, VAT, SSCL, TDL, Net Total, Cash Tendered, Balance/Change, or Card Payment rows inside "items".
2. For each line item, "amount" MUST be the final line total (e.g., if a line says "2 x Cheese Kottu @ 1,800 = 3,600.00", return name: "Cheese Kottu (x2)", quantity: 2, amount: 3600).
3. Strip thousand-separator commas from numbers (e.g., "12,450.00" -> 12450).
4. Sri Lankan restaurants frequently add a 10% Service Charge (SC) and/or VAT/SSCL/TDL taxes. Compute "serviceChargePercent" and "taxPercent" accurately so that:
   subtotal + (subtotal * serviceChargePercent / 100) + ((subtotal + sc) * taxPercent / 100) ≈ printedTotal.
5. If there is a receipt-wide discount, apply it proportionally so items + charges match printedTotal, and mention it briefly in "notes".
6. If an item name is abbreviated on a thermal receipt (e.g., "CHK KOTTU LRG"), expand slightly only when obvious without inventing dishes.
7. If the photo is NOT a receipt or is completely unreadable, return an empty items array, printedTotal: 0, confidence: "low", and explain why in "notes".`;

function isAllowedOrigin(request) {
  const origin = request.headers.get('origin');
  if (!origin) return true;
  try {
    const { hostname, protocol } = new URL(origin);
    if (hostname === 'splitlkr.vercel.app') return true;
    if (hostname.endsWith('.vercel.app') && hostname.startsWith('splitlkr-')) return true;
    // Allow local dev & Capacitor Android/iOS native WebView (`https://localhost`, `capacitor://localhost`)
    if (hostname === 'localhost' || hostname === '127.0.0.1') {
      if (protocol === 'http:' || protocol === 'https:' || protocol === 'capacitor:') return true;
    }
    return false;
  } catch {
    return false;
  }
}

function getCorsHeaders(request) {
  const origin = request.headers.get('origin');
  if (!origin || !isAllowedOrigin(request)) return {};
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, x-gemini-api-key',
    Vary: 'Origin',
  };
}

function jsonWithCors(request, payload, status = 200) {
  return Response.json(payload, {
    status,
    headers: getCorsHeaders(request),
  });
}

export async function OPTIONS(request) {
  if (!isAllowedOrigin(request)) {
    return new Response(null, { status: 403 });
  }
  return new Response(null, { status: 204, headers: getCorsHeaders(request) });
}

async function verifySupabaseUser(accessToken) {
  const supabaseUrl = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').trim();
  const supabaseKey = (
    process.env.SUPABASE_ANON_KEY ||
    process.env.VITE_SUPABASE_ANON_KEY ||
    ''
  ).trim();

  if (!supabaseUrl || !supabaseKey) {
    return { ok: false, status: 500, error: 'Auth verification is not configured on the server.' };
  }

  const res = await fetch(`${supabaseUrl}/auth/v1/user`, {
    method: 'GET',
    headers: {
      apikey: supabaseKey,
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (!res.ok) {
    return {
      ok: false,
      status: 401,
      code: 'AUTH_REQUIRED',
      error: 'Your session expired. Please sign in again to scan receipts.',
    };
  }

  const user = await res.json();
  if (!user?.id) {
    return {
      ok: false,
      status: 401,
      code: 'AUTH_REQUIRED',
      error: 'Please sign in to scan receipts.',
    };
  }

  return { ok: true, user, supabaseUrl, supabaseKey };
}

async function consumeDailyQuota(supabaseUrl, supabaseKey, accessToken) {
  const res = await fetch(`${supabaseUrl}/rest/v1/rpc/consume_receipt_scan_quota`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: supabaseKey,
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify({ p_daily_limit: DAILY_SCAN_LIMIT }),
  });

  if (!res.ok) {
    const text = await res.text().catch(() => '');
    console.error('[scan-receipt] Quota RPC failed:', res.status, text);
    return { ok: false, status: 503, error: 'Could not verify scan quota. Please try again.' };
  }

  const quota = await res.json();
  if (!quota?.allowed) {
    return {
      ok: false,
      status: 429,
      code: 'RATE_LIMITED',
      quota,
      error: `Daily scan limit reached (${quota?.limit || DAILY_SCAN_LIMIT} scans per 24 hours). Try again tomorrow.`,
    };
  }

  return { ok: true, quota };
}

/**
 * GET /api/scan-receipt -> Status check (no secrets exposed)
 */
export async function GET(request) {
  return jsonWithCors(request, {
    configured: Boolean(process.env.GEMINI_API_KEY),
    requiresAuth: Boolean(process.env.GEMINI_API_KEY),
    dailyLimit: DAILY_SCAN_LIMIT,
    model: GEMINI_MODEL,
  });
}

/**
 * POST /api/scan-receipt
 * Protected by:
 * 1. Origin allowlist
 * 2. Verified Supabase JWT (`Authorization: Bearer <token>`)
 * 3. Atomic 15/day per-user Postgres quota
 * 4. Strict MIME type & payload size validation
 */
export async function POST(request) {
  const startedAt = performance.now();

  try {
    // 1. Block cross-origin abuse from third-party websites
    if (!isAllowedOrigin(request)) {
      metric('receipt.scan', 1, { outcome: 'forbidden_origin', model: GEMINI_MODEL });
      return jsonWithCors(request, { error: 'Forbidden origin.' }, 403);
    }

    const headerKey = request.headers.get('x-gemini-api-key')?.trim();
    const serverKey = process.env.GEMINI_API_KEY?.trim();
    const usingServerKey = Boolean(serverKey && !headerKey);
    const apiKey = headerKey || serverKey;

    if (!apiKey) {
      metric('receipt.scan', 1, { outcome: 'unconfigured', model: GEMINI_MODEL });
      return jsonWithCors(
        request,
        {
          error: 'Receipt scanning is not configured on the server yet.',
          code: 'MISSING_API_KEY',
        },
        503
      );
    }

    // 2. Verify Supabase login + enforce per-user 24h quota whenever using server's API key
    let quota = null;
    if (usingServerKey) {
      const authHeader = request.headers.get('authorization') || '';
      const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';

      if (!token) {
        metric('receipt.scan', 1, { outcome: 'unauthorized', model: GEMINI_MODEL });
        return jsonWithCors(
          request,
          {
            error: 'Please sign in to scan receipts.',
            code: 'AUTH_REQUIRED',
          },
          401
        );
      }

      const authCheck = await verifySupabaseUser(token);
      if (!authCheck.ok) {
        metric('receipt.scan', 1, { outcome: 'unauthorized', model: GEMINI_MODEL });
        return jsonWithCors(
          request,
          { error: authCheck.error, code: authCheck.code },
          authCheck.status
        );
      }

      const quotaCheck = await consumeDailyQuota(
        authCheck.supabaseUrl,
        authCheck.supabaseKey,
        token
      );
      if (!quotaCheck.ok) {
        metric('receipt.scan', 1, {
          outcome: quotaCheck.status === 429 ? 'rate_limited' : 'quota_error',
          model: GEMINI_MODEL,
        });
        return jsonWithCors(
          request,
          {
            error: quotaCheck.error,
            code: quotaCheck.code,
            quota: quotaCheck.quota,
          },
          quotaCheck.status
        );
      }
      quota = quotaCheck.quota;
    }

    // 3. Validate request body, MIME type, and payload size
    const body = await request.json().catch(() => null);
    if (!body || !body.imageBase64 || typeof body.imageBase64 !== 'string') {
      metric('receipt.scan', 1, { outcome: 'invalid_input', model: GEMINI_MODEL });
      return jsonWithCors(request, { error: 'Missing receipt image data.' }, 400);
    }

    const mimeType = String(body.mimeType || 'image/jpeg').toLowerCase();
    if (!ALLOWED_MIME_TYPES.has(mimeType)) {
      metric('receipt.scan', 1, { outcome: 'invalid_mime', model: GEMINI_MODEL });
      return jsonWithCors(
        request,
        { error: 'Unsupported file format. Please upload a JPG, PNG, or WebP photo.' },
        400
      );
    }

    const base64Data = body.imageBase64.includes(',')
      ? body.imageBase64.split(',')[1]
      : body.imageBase64;

    if (!base64Data || base64Data.length < 100 || base64Data.length > 5_200_000) {
      metric('receipt.scan', 1, { outcome: 'payload_invalid_size', model: GEMINI_MODEL });
      return jsonWithCors(
        request,
        { error: 'Receipt image size is invalid or too large. Try a standard phone photo.' },
        413
      );
    }

    // 4. Call Gemini Vision with strict structured JSON schema
    const geminiRes = await fetch(`${GEMINI_ENDPOINT}?key=${encodeURIComponent(apiKey)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: SYSTEM_PROMPT }],
        },
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: 'Extract all line items, merchant, date, service charge, taxes, and grand total from this receipt photo.',
              },
              {
                inlineData: {
                  mimeType,
                  data: base64Data,
                },
              },
            ],
          },
        ],
        generationConfig: {
          temperature: 0.1,
          responseMimeType: 'application/json',
          responseSchema: RECEIPT_SCHEMA,
        },
      }),
    });

    if (!geminiRes.ok) {
      const errBody = await geminiRes.json().catch(() => ({}));
      const msg = errBody?.error?.message || `Scanner returned HTTP ${geminiRes.status}`;
      console.error('[scan-receipt] Gemini API error:', geminiRes.status, msg);
      metric('receipt.scan', 1, { outcome: 'provider_error', model: GEMINI_MODEL });

      const friendly =
        geminiRes.status === 400 || geminiRes.status === 403
          ? 'Receipt scanner authorization failed. Please contact the app owner.'
          : geminiRes.status === 429
          ? 'Scanner is temporarily busy. Wait a few seconds and try again.'
          : `Could not scan receipt: ${msg}`;

      return jsonWithCors(request, { error: friendly }, geminiRes.status === 429 ? 429 : 502);
    }

    const geminiJson = await geminiRes.json();
    const rawText = geminiJson?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) {
      console.error('[scan-receipt] Empty Gemini response:', JSON.stringify(geminiJson).slice(0, 400));
      metric('receipt.scan', 1, { outcome: 'empty_response', model: GEMINI_MODEL });
      return jsonWithCors(
        request,
        { error: 'Could not read text from this photo. Try a clearer, well-lit shot.' },
        422
      );
    }

    const parsed = JSON.parse(rawText);
    metric('receipt.scan', 1, { outcome: 'success', model: GEMINI_MODEL });

    return jsonWithCors(request, {
      result: parsed,
      model: GEMINI_MODEL,
      quota,
    });
  } catch (err) {
    console.error('[scan-receipt] Unexpected error:', err);
    metric('receipt.scan', 1, { outcome: 'error', model: GEMINI_MODEL });
    return jsonWithCors(
      request,
      { error: 'Unexpected error while scanning receipt. Please try again.' },
      500
    );
  } finally {
    metric('receipt.scan_duration_ms', performance.now() - startedAt, { model: GEMINI_MODEL });
  }
}
