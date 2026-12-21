import { describe, it, expect } from 'vitest';
import { normalizeScannedReceipt, SAMPLE_RECEIPT_SCANS } from './receiptScanner.js';

describe('Receipt Scanner Normalizer', () => {
  it('normalizes a Sri Lankan restaurant receipt with 10% SC and verifies exact total match', () => {
    const sample = SAMPLE_RECEIPT_SCANS[0].raw;
    const normalized = normalizeScannedReceipt(sample, ['m1', 'm2']);

    expect(normalized.merchant).toBe('Café Chill — Ella');
    expect(normalized.category).toBe('food');
    expect(normalized.items).toHaveLength(4);
    expect(normalized.serviceChargePercent).toBe(10);
    expect(normalized.printedTotal).toBe(13200);
    expect(normalized.computedTotal).toBe(13200);
    expect(normalized.isExactMatch).toBe(true);
    expect(normalized.totalDiff).toBe(0);
    // Every item defaults to all members assigned so user just taps to customize
    expect(normalized.items[0].assignedTo).toEqual(['m1', 'm2']);
  });

  it('flags total discrepancy cleanly when printed total differs from extracted items', () => {
    const normalized = normalizeScannedReceipt(
      {
        merchant: 'Random Cafe',
        category: 'unknown_cat',
        date: 'not-a-date',
        items: [
          { name: 'Tea', amount: 400 },
          { name: 'Bad zero item', amount: 0 },
        ],
        serviceChargePercent: 10,
        taxPercent: 0,
        printedTotal: 500,
        confidence: 'medium',
      },
      ['m1']
    );

    expect(normalized.category).toBe('food'); // fallback
    expect(normalized.date).toBe(''); // invalid date stripped
    expect(normalized.items).toHaveLength(1);
    expect(normalized.computedTotal).toBe(440);
    expect(normalized.isExactMatch).toBe(false);
    expect(normalized.totalDiff).toBe(-60);
  });
});
