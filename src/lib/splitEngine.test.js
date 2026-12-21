import { describe, it, expect } from 'vitest';
import { calculateExpenseSplits, calculateItemizedSplit, validatePayers } from './splitEngine.js';
import { calculateMemberBalances, simplifyDebts, calculateDirectDebts } from './debtSimplifier.js';
import { evaluateAmountExpression } from './currency.js';

describe('SplitLKR Split Engine', () => {
  it('splits equally with exact cent distribution (Rs. 100 / 3)', () => {
    const res = calculateExpenseSplits({
      totalAmount: 100,
      splitType: 'equal',
      participantIds: ['a', 'b', 'c'],
    });
    expect(res.error).toBeNull();
    const sum = Object.values(res.splits).reduce((s, v) => s + v, 0);
    expect(Number(sum.toFixed(2))).toBe(100);
    expect(res.splits.a).toBe(33.34);
    expect(res.splits.b).toBe(33.33);
    expect(res.splits.c).toBe(33.33);
  });

  it('validates exact splits', () => {
    const ok = calculateExpenseSplits({
      totalAmount: 5000,
      splitType: 'exact',
      participantIds: ['a', 'b'],
      exactAmounts: { a: 3200, b: 1800 },
    });
    expect(ok.error).toBeNull();
    expect(ok.splits).toEqual({ a: 3200, b: 1800 });

    const bad = calculateExpenseSplits({
      totalAmount: 5000,
      splitType: 'exact',
      participantIds: ['a', 'b'],
      exactAmounts: { a: 3000, b: 1500 },
    });
    expect(bad.error).toContain('500.00');
  });

  it('calculates percentage and share splits accurately', () => {
    const pct = calculateExpenseSplits({
      totalAmount: 10000,
      splitType: 'percentage',
      participantIds: ['a', 'b'],
      percentages: { a: 60, b: 40 },
    });
    expect(pct.error).toBeNull();
    expect(pct.splits).toEqual({ a: 6000, b: 4000 });

    const shares = calculateExpenseSplits({
      totalAmount: 9000,
      splitType: 'shares',
      participantIds: ['couple', 'single'],
      shares: { couple: 2, single: 1 },
    });
    expect(shares.error).toBeNull();
    expect(shares.splits).toEqual({ couple: 6000, single: 3000 });
  });

  it('splits itemized restaurant bill with 10% service charge proportionally', () => {
    const res = calculateItemizedSplit({
      items: [
        { id: '1', name: 'Cheese Kottu', amount: 2000, assignedTo: ['a', 'b'] },
        { id: '2', name: 'Iced Milo', amount: 1000, assignedTo: ['a'] },
      ],
      serviceChargePercent: 10,
      taxPercent: 0,
    });
    expect(res.error).toBeNull();
    expect(res.subtotal).toBe(3000);
    expect(res.serviceChargeAmount).toBe(300);
    expect(res.total).toBe(3300);
    // A subtotal = 2000 (2/3 of 3000) -> +200 SC = 2200
    // B subtotal = 1000 (1/3 of 3000) -> +100 SC = 1100
    expect(res.splits).toEqual({ a: 2200, b: 1100 });
  });

  it('validates multi-payer totals', () => {
    expect(validatePayers({ a: 6000, b: 4000 }, 10000)).toBeNull();
    expect(validatePayers({ a: 5000, b: 4000 }, 10000)).toContain('1000.00');
  });
});

describe('SplitLKR Debt Simplifier', () => {
  const members = [
    { id: 'a', name: 'Kasun' },
    { id: 'b', name: 'Nimal' },
    { id: 'c', name: 'Dilani' },
  ];

  it('simplifies chain debt A->B->C into a single transfer A->C', () => {
    const expenses = [
      // B pays 1000 for A
      { id: 'e1', amount: 1000, paidBy: { b: 1000 }, splits: { a: 1000 } },
      // C pays 1000 for B
      { id: 'e2', amount: 1000, paidBy: { c: 1000 }, splits: { b: 1000 } },
    ];

    const direct = calculateDirectDebts(members, expenses);
    expect(direct).toHaveLength(2);

    const simplified = simplifyDebts(members, expenses);
    expect(simplified).toEqual([{ from: 'a', to: 'c', amount: 1000 }]);

    const balances = calculateMemberBalances(members, expenses);
    expect(balances.a.netBalance).toBe(-1000);
    expect(balances.b.netBalance).toBe(0);
    expect(balances.c.netBalance).toBe(1000);
  });

  it('reduces balances to 0 after recording a settlement', () => {
    const expenses = [
      { id: 'e1', amount: 3000, paidBy: { a: 3000 }, splits: { a: 1500, b: 1500 } },
      { id: 's1', amount: 1500, isSettlement: true, paidBy: { b: 1500 }, splits: { a: 1500 } },
    ];

    const simplified = simplifyDebts(members, expenses);
    expect(simplified).toEqual([]);
  });
});

describe('Quick Amount Calculator', () => {
  it('safely evaluates arithmetic expressions for expense amounts', () => {
    expect(evaluateAmountExpression('2500 + 850')).toBe(3350);
    expect(evaluateAmountExpression('1200 * 3 - 200')).toBe(3400);
    expect(evaluateAmountExpression('(1500 + 500) / 2')).toBe(1000);
    expect(evaluateAmountExpression('12,450.50')).toBe(12450.5);
    expect(evaluateAmountExpression('alert(1)')).toBeNull();
  });
});
