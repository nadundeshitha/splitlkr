import { toCents, fromCents } from './currency.js';

/**
 * Splitwise-style Expense Split Engine
 *
 * Supports all 6 split modes:
 * 1. 'equal'      - Split total evenly across selected participants
 * 2. 'exact'      - Specify exact LKR amount owed by each participant
 * 3. 'percentage' - Specify % owed by each participant (must sum to 100%)
 * 4. 'shares'     - Specify weight/shares per person (e.g., 2x for a couple, 1x for single)
 * 5. 'itemized'   - Line items assigned to specific people + proportional service charge & tax!
 *
 * Also supports Single Payer AND Multiple Payers (e.g., Kasun paid Rs. 6,000, Nimal paid Rs. 4,000).
 */

/**
 * Distributes an integer `totalCents` proportionally by `weights` (array of { memberId, weight })
 * using the Largest Remainder Method so the resulting cents ALWAYS sum to `totalCents`.
 */
export function allocateCentsByWeights(totalCents, entries) {
  const valid = entries.filter((e) => e.weight > 0);
  if (valid.length === 0 || totalCents === 0) {
    return Object.fromEntries(entries.map((e) => [e.memberId, 0]));
  }

  const totalWeight = valid.reduce((sum, e) => sum + e.weight, 0);
  const raw = valid.map((e) => {
    const exact = (totalCents * e.weight) / totalWeight;
    const floored = Math.floor(exact);
    return {
      memberId: e.memberId,
      cents: floored,
      remainder: exact - floored,
    };
  });

  let leftover = totalCents - raw.reduce((sum, r) => sum + r.cents, 0);
  // Sort descending by fractional remainder to award leftover cents fairly
  const byRemainder = [...raw].sort((a, b) => b.remainder - a.remainder);
  for (let i = 0; i < leftover; i++) {
    byRemainder[i % byRemainder.length].cents += 1;
  }

  const result = Object.fromEntries(entries.map((e) => [e.memberId, 0]));
  for (const r of raw) {
    result[r.memberId] = r.cents;
  }
  return result;
}

/**
 * Calculate each participant's owed amount (in LKR) for any split mode.
 * Returns { splits: { [memberId]: number }, total: number, error: string | null }
 */
export function calculateExpenseSplits({
  totalAmount,
  splitType,
  participantIds = [],
  exactAmounts = {},
  percentages = {},
  shares = {},
  items = [],
  serviceChargePercent = 0,
  taxPercent = 0,
}) {
  if (splitType === 'itemized') {
    return calculateItemizedSplit({ items, serviceChargePercent, taxPercent });
  }

  const totalCents = toCents(totalAmount);
  if (totalCents <= 0) {
    return { splits: {}, total: 0, error: 'Total amount must be greater than Rs. 0.' };
  }

  if (!participantIds.length) {
    return { splits: {}, total: fromCents(totalCents), error: 'Select at least one person to split with.' };
  }

  if (splitType === 'equal') {
    const allocated = allocateCentsByWeights(
      totalCents,
      participantIds.map((memberId) => ({ memberId, weight: 1 }))
    );
    return {
      splits: centsMapToLKR(allocated),
      total: fromCents(totalCents),
      error: null,
    };
  }

  if (splitType === 'exact') {
    const splitsCents = {};
    let sumCents = 0;
    for (const id of participantIds) {
      const c = toCents(exactAmounts[id] || 0);
      if (c < 0) {
        return { splits: {}, total: fromCents(totalCents), error: 'Amounts cannot be negative.' };
      }
      splitsCents[id] = c;
      sumCents += c;
    }

    const diffCents = totalCents - sumCents;
    if (diffCents !== 0) {
      const verb = diffCents > 0 ? 'left to assign' : 'over the total';
      return {
        splits: centsMapToLKR(splitsCents),
        total: fromCents(totalCents),
        error: `Rs. ${fromCents(Math.abs(diffCents)).toFixed(2)} ${verb}.`,
      };
    }

    return {
      splits: centsMapToLKR(splitsCents),
      total: fromCents(totalCents),
      error: null,
    };
  }

  if (splitType === 'percentage') {
    let sumPct = 0;
    const entries = [];
    for (const id of participantIds) {
      const pct = Number(percentages[id]) || 0;
      if (pct < 0) {
        return { splits: {}, total: fromCents(totalCents), error: 'Percentages cannot be negative.' };
      }
      sumPct += pct;
      entries.push({ memberId: id, weight: pct });
    }

    if (Math.abs(sumPct - 100) > 0.01) {
      const diff = (100 - sumPct).toFixed(1);
      return {
        splits: {},
        total: fromCents(totalCents),
        error:
          Number(diff) > 0
            ? `Percentages must total 100% (${diff}% remaining).`
            : `Percentages exceed 100% by ${Math.abs(Number(diff))}%.`,
      };
    }

    const allocated = allocateCentsByWeights(totalCents, entries);
    return {
      splits: centsMapToLKR(allocated),
      total: fromCents(totalCents),
      error: null,
    };
  }

  if (splitType === 'shares') {
    const entries = participantIds.map((id) => ({
      memberId: id,
      weight: Math.max(0, Number(shares[id]) || 0),
    }));
    const totalShares = entries.reduce((sum, e) => sum + e.weight, 0);
    if (totalShares <= 0) {
      return { splits: {}, total: fromCents(totalCents), error: 'Assign at least 1 share.' };
    }

    const allocated = allocateCentsByWeights(totalCents, entries);
    return {
      splits: centsMapToLKR(allocated),
      total: fromCents(totalCents),
      error: null,
    };
  }

  return { splits: {}, total: fromCents(totalCents), error: `Unsupported split type: ${splitType}` };
}

/**
 * Itemized Receipt Split:
 * Each item has { id, name, amount, assignedTo: [memberId, ...] }.
 * Service charge (e.g., 10% in Sri Lankan restaurants) and tax/VAT are split
 * proportionally to each person's subtotal!
 */
export function calculateItemizedSplit({ items = [], serviceChargePercent = 0, taxPercent = 0 }) {
  const validItems = items.filter((item) => toCents(item.amount) > 0);
  if (validItems.length === 0) {
    return {
      splits: {},
      subtotal: 0,
      serviceChargeAmount: 0,
      taxAmount: 0,
      total: 0,
      error: 'Add at least one bill item with an amount.',
    };
  }

  const unassigned = validItems.find((item) => !item.assignedTo || item.assignedTo.length === 0);
  if (unassigned) {
    return {
      splits: {},
      subtotal: 0,
      serviceChargeAmount: 0,
      taxAmount: 0,
      total: 0,
      error: `Assign "${unassigned.name || 'Unnamed item'}" to at least one person.`,
    };
  }

  const personSubtotalsCents = {};
  let subtotalCents = 0;

  for (const item of validItems) {
    const itemCents = toCents(item.amount);
    subtotalCents += itemCents;
    const itemAllocated = allocateCentsByWeights(
      itemCents,
      item.assignedTo.map((memberId) => ({ memberId, weight: 1 }))
    );
    for (const [memberId, cents] of Object.entries(itemAllocated)) {
      personSubtotalsCents[memberId] = (personSubtotalsCents[memberId] || 0) + cents;
    }
  }

  const scPct = Math.max(0, Number(serviceChargePercent) || 0);
  const txPct = Math.max(0, Number(taxPercent) || 0);

  // Sri Lankan restaurant bills typically compute Service Charge on subtotal,
  // and Tax on (subtotal + service charge) or subtotal; we compute cleanly on subtotal
  // so numbers match transparent receipt math.
  const serviceChargeCents = Math.round((subtotalCents * scPct) / 100);
  const taxCents = Math.round(((subtotalCents + serviceChargeCents) * txPct) / 100);
  const grandTotalCents = subtotalCents + serviceChargeCents + taxCents;

  const extraCents = serviceChargeCents + taxCents;
  const entries = Object.entries(personSubtotalsCents).map(([memberId, cents]) => ({
    memberId,
    weight: cents,
  }));

  const extraAllocated = extraCents > 0 ? allocateCentsByWeights(extraCents, entries) : {};
  const finalCents = {};
  for (const [memberId, subCents] of Object.entries(personSubtotalsCents)) {
    finalCents[memberId] = subCents + (extraAllocated[memberId] || 0);
  }

  return {
    splits: centsMapToLKR(finalCents),
    subtotal: fromCents(subtotalCents),
    serviceChargeAmount: fromCents(serviceChargeCents),
    taxAmount: fromCents(taxCents),
    total: fromCents(grandTotalCents),
    error: null,
  };
}

/**
 * Validate multiple payers: sum of paidBy entries must equal totalAmount.
 */
export function validatePayers(paidByMap, totalAmount) {
  const totalCents = toCents(totalAmount);
  let paidCents = 0;
  for (const val of Object.values(paidByMap || {})) {
    const c = toCents(val);
    if (c < 0) return 'Paid amounts cannot be negative.';
    paidCents += c;
  }
  const diffCents = totalCents - paidCents;
  if (diffCents !== 0) {
    const verb = diffCents > 0 ? 'remaining to cover' : 'over the bill total';
    return `Payers total is off by Rs. ${fromCents(Math.abs(diffCents)).toFixed(2)} (${verb}).`;
  }
  return null;
}

function centsMapToLKR(centsMap) {
  const out = {};
  for (const [id, cents] of Object.entries(centsMap)) {
    if (cents > 0) {
      out[id] = fromCents(cents);
    }
  }
  return out;
}
