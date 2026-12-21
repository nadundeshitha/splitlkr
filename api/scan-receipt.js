import { metric } from '@vercel/functions';

const GEMINI_MODEL = process.env.GEMINI_MODEL?.trim() || 'gemini-3.5-flash-lite';
const GEMINI_ENDPOINT = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`;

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
5. If there is a receipt-wide discount (e.g., Keells Nexus / loyalty / promo discount), include a negative-free note or apply it proportionally so items + charges match printedTotal, and mention it briefly in "notes".
6. If an item name is abbreviated on a thermal receipt (e.g., "CHK KOTTU LRG"), expand slightly only when obvious (e.g., "Chicken Kottu (Large)") without inventing dishes.
7. If the photo is NOT a receipt or is completely unreadable, return an empty items array, printedTotal: 0, confidence: "low", and explain why in "notes".`;

/**
 * GET /api/scan-receipt -> Lightweight status check so the frontend knows
 * whether server-side Gemini AI scanning is configured & ready.
 */
export async function GET() {
  return Response.json({
    configured: Boolean(process.env.GEMINI_API_KEY),
    model: GEMINI_MODEL,
  });
}

/**
 * POST /api/scan-receipt
 * Body: { imageBase64: string, mimeType?: string }
 * Optional header: `x-gemini-api-key` (allows BYOK if server env var isn't set)
 */
export async function POST(request) {
  const startedAt = performance.now();

  try {
    const headerKey = request.headers.get('x-gemini-api-key')?.trim();
    const apiKey = process.env.GEMINI_API_KEY?.trim() || headerKey;

    if (!apiKey) {
      metric('receipt.scan', 1, { outcome: 'unconfigured', model: GEMINI_MODEL });
      return Response.json(
        {
          error:
            'Gemini AI key is not configured on the server yet. Add GEMINI_API_KEY in Vercel or enter your own free Gemini API key in Scanner Settings.',
          code: 'MISSING_API_KEY',
        },
        { status: 503 }
      );
    }

    const body = await request.json().catch(() => null);
    if (!body || !body.imageBase64 || typeof body.imageBase64 !== 'string') {
      metric('receipt.scan', 1, { outcome: 'invalid_input', model: GEMINI_MODEL });
      return Response.json({ error: 'Missing receipt image data.' }, { status: 400 });
    }

    // Strip optional data URL prefix ("data:image/jpeg;base64,...")
    const base64Data = body.imageBase64.includes(',')
      ? body.imageBase64.split(',')[1]
      : body.imageBase64;
    const mimeType = body.mimeType || 'image/jpeg';

    // Guard against huge raw payloads
    if (base64Data.length > 5_500_000) {
      metric('receipt.scan', 1, { outcome: 'payload_too_large', model: GEMINI_MODEL });
      return Response.json(
        { error: 'Receipt image is too large. Please try a smaller photo.' },
        { status: 413 }
      );
    }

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
      const msg = errBody?.error?.message || `Gemini API returned HTTP ${geminiRes.status}`;
      console.error('[scan-receipt] Gemini API error:', geminiRes.status, msg);
      metric('receipt.scan', 1, { outcome: 'provider_error', model: GEMINI_MODEL });

      const friendly =
        geminiRes.status === 400 || geminiRes.status === 403
          ? 'Invalid or unauthorized Gemini API key. Check your key in Google AI Studio.'
          : geminiRes.status === 429
          ? 'Gemini free-tier rate limit reached. Wait a few seconds and try again.'
          : `Gemini scanning failed: ${msg}`;

      return Response.json({ error: friendly }, { status: geminiRes.status === 429 ? 429 : 502 });
    }

    const geminiJson = await geminiRes.json();
    const rawText = geminiJson?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) {
      console.error('[scan-receipt] Empty Gemini response:', JSON.stringify(geminiJson).slice(0, 400));
      metric('receipt.scan', 1, { outcome: 'empty_response', model: GEMINI_MODEL });
      return Response.json(
        { error: 'Gemini could not read text from this image. Try a clearer, well-lit photo.' },
        { status: 422 }
      );
    }

    const parsed = JSON.parse(rawText);
    metric('receipt.scan', 1, { outcome: 'success', model: GEMINI_MODEL });

    return Response.json({
      result: parsed,
      model: GEMINI_MODEL,
    });
  } catch (err) {
    console.error('[scan-receipt] Unexpected error:', err);
    metric('receipt.scan', 1, { outcome: 'error', model: GEMINI_MODEL });
    return Response.json(
      { error: 'Unexpected error while scanning receipt. Please try again.' },
      { status: 500 }
    );
  } finally {
    metric('receipt.scan_duration_ms', performance.now() - startedAt, { model: GEMINI_MODEL });
  }
}
