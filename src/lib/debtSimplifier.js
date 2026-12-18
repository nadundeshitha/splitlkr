import { toCents, fromCents } from './currency.js';

/**
 * Debt Simplification Engine (The core Splitwise Algorithm!)
 *
 * Step 1: Compute every member's single Net Balance across all expenses + settlements:
 *         netBalance[member] = totalPaid - totalOwed
 *         - Positive (+) means the group OWES this person money (Creditor)
 *         - Negative (-) means this person OWES the group money (Debtor)
 *
 * Step 2 (Simplified mode):
 *         Repeatedly pair the biggest Debtor with the biggest Creditor and transfer
 *         min(debtorOwes, creditorOwed). This guarantees the minimum number of transfers!
 *
 * Step 2 (Direct / Unsimplified mode):
 *         Tracks exact pairwise debts between every pair of people per expense so users
 *         can toggle "Simplify Group Debts" ON/OFF and literally see the difference!
 */

/**
 * Compute per-member stats for a group:
 * { [memberId]: { totalPaid, totalShare, netBalance } }
 */
export function calculateMemberBalances(members, expenses) {
  const stats = {};
  for (const m of members) {
    stats[m.id] = {
      memberId: m.id,
      totalPaidCents: 0,
      totalShareCents: 0,
      netCents: 0,
    };
  }

  for (const exp of expenses) {
    // Support both single payer and multiple payers via `paidBy: { [memberId]: amount }`
    const paidBy = exp.paidBy || {};
    const splits = exp.splits || {};

    for (const [memberId, amount] of Object.entries(paidBy)) {
      if (!stats[memberId]) continue;
      const c = toCents(amount);
      stats[memberId].netCents += c;
      // Settlements move money between members without inflating group "spending"
      if (!exp.isSettlement) {
        stats[memberId].totalPaidCents += c;
      }
    }

    for (const [memberId, amount] of Object.entries(splits)) {
      if (!stats[memberId]) continue;
      const c = toCents(amount);
      stats[memberId].netCents -= c;
      if (!exp.isSettlement) {
        stats[memberId].totalShareCents += c;
      }
    }
  }

  const result = {};
  for (const [id, s] of Object.entries(stats)) {
    result[id] = {
      memberId: id,
      totalPaid: fromCents(s.totalPaidCents),
      totalShare: fromCents(s.totalShareCents),
      netBalance: fromCents(s.netCents),
      netCents: s.netCents,
    };
  }
  return result;
}

/**
 * Greedy Debt Simplification (Min Cash Flow)
 * Returns array of transfers: [{ from: debtorId, to: creditorId, amount: number }]
 */
export function simplifyDebts(members, expenses) {
  const balances = calculateMemberBalances(members, expenses);

  const debtors = [];
  const creditors = [];

  for (const b of Object.values(balances)) {
    if (b.netCents < -1) {
      debtors.push({ memberId: b.memberId, cents: -b.netCents });
    } else if (b.netCents > 1) {
      creditors.push({ memberId: b.memberId, cents: b.netCents });
    }
  }

  const transfers = [];

  while (debtors.length > 0 && creditors.length > 0) {
    // Sort descending so largest debtor pays largest creditor first
    debtors.sort((a, b) => b.cents - a.cents);
    creditors.sort((a, b) => b.cents - a.cents);

    const debtor = debtors[0];
    const creditor = creditors[0];
    const settleCents = Math.min(debtor.cents, creditor.cents);

    if (settleCents > 0) {
      transfers.push({
        from: debtor.memberId,
        to: creditor.memberId,
        amount: fromCents(settleCents),
      });
    }

    debtor.cents -= settleCents;
    creditor.cents -= settleCents;

    if (debtor.cents <= 1) debtors.shift();
    if (creditor.cents <= 1) creditors.shift();
  }

  return transfers;
}

/**
 * Direct Pairwise Debts (Unsimplified mode)
 * Calculates who owes whom directly from each expense before global simplification.
 */
export function calculateDirectDebts(members, expenses) {
  const memberIds = members.map((m) => m.id);
  // pairNet["A|B"] > 0 means A owes B that many cents (with A < B lexicographically)
  const pairNet = {};

  const addDebt = (fromId, toId, cents) => {
    if (fromId === toId || cents <= 0) return;
    if (fromId < toId) {
      const key = `${fromId}|${toId}`;
      pairNet[key] = (pairNet[key] || 0) + cents;
    } else {
      const key = `${toId}|${fromId}`;
      pairNet[key] = (pairNet[key] || 0) - cents;
    }
  };

  for (const exp of expenses) {
    // Compute net per member for JUST this single expense
    const expNet = {};
    for (const id of memberIds) expNet[id] = 0;

    for (const [id, amt] of Object.entries(exp.paidBy || {})) {
      if (id in expNet) expNet[id] += toCents(amt);
    }
    for (const [id, amt] of Object.entries(exp.splits || {})) {
      if (id in expNet) expNet[id] -= toCents(amt);
    }

    const expDebtors = [];
    const expCreditors = [];
    for (const [id, net] of Object.entries(expNet)) {
      if (net < 0) expDebtors.push({ id, cents: -net });
      else if (net > 0) expCreditors.push({ id, cents: net });
    }

    let i = 0;
    let j = 0;
    while (i < expDebtors.length && j < expCreditors.length) {
      const pay = Math.min(expDebtors[i].cents, expCreditors[j].cents);
      addDebt(expDebtors[i].id, expCreditors[j].id, pay);
      expDebtors[i].cents -= pay;
      expCreditors[j].cents -= pay;
      if (expDebtors[i].cents === 0) i++;
      if (expCreditors[j].cents === 0) j++;
    }
  }

  const transfers = [];
  for (const [key, cents] of Object.entries(pairNet)) {
    if (Math.abs(cents) <= 1) continue;
    const [a, b] = key.split('|');
    if (cents > 0) {
      transfers.push({ from: a, to: b, amount: fromCents(cents) });
    } else {
      transfers.push({ from: b, to: a, amount: fromCents(-cents) });
    }
  }

  transfers.sort((x, y) => y.amount - x.amount);
  return transfers;
}

/**
 * Total real group spending (excluding settlement transfers)
 */
export function calculateGroupTotalSpend(expenses) {
  const totalCents = expenses
    .filter((e) => !e.isSettlement)
    .reduce((sum, e) => sum + toCents(e.amount), 0);
  return fromCents(totalCents);
}
