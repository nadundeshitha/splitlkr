import { formatLKR, formatShortDate } from './currency.js';
import {
  calculateMemberBalances,
  simplifyDebts,
  calculateDirectDebts,
  calculateGroupTotalSpend,
} from './debtSimplifier.js';

/**
 * Generates a clean, WhatsApp-ready settlement summary message for a group.
 */
export function buildWhatsAppSummary(group, expenses, useSimplified = true) {
  const memberMap = Object.fromEntries(group.members.map((m) => [m.id, m.name]));
  const totalSpend = calculateGroupTotalSpend(expenses);
  const balances = calculateMemberBalances(group.members, expenses);
  const transfers = useSimplified
    ? simplifyDebts(group.members, expenses)
    : calculateDirectDebts(group.members, expenses);

  const lines = [];
  lines.push(`🧾 *${group.name} — Settlement Summary*`);
  lines.push(`Total Group Spend: *${formatLKR(totalSpend)}* (${expenses.filter((e) => !e.isSettlement).length} expenses)`);
  lines.push('');

  lines.push(`📊 *Member Balances*`);
  for (const m of group.members) {
    const b = balances[m.id];
    const status =
      b.netBalance > 0.01
        ? `gets back ${formatLKR(b.netBalance)}`
        : b.netBalance < -0.01
        ? `owes ${formatLKR(Math.abs(b.netBalance))}`
        : `settled up ✅`;
    lines.push(`• ${m.name}: ${status}`);
  }

  lines.push('');
  if (transfers.length === 0) {
    lines.push('🎉 *All settled up! Nobody owes anything.*');
  } else {
    lines.push(
      useSimplified
        ? `💸 *Suggested Transfers (Simplified — ${transfers.length} payments)*`
        : `💸 *Direct Transfers (${transfers.length} payments)*`
    );
    transfers.forEach((t, idx) => {
      lines.push(
        `${idx + 1}. *${memberMap[t.from]}* ➡️ *${memberMap[t.to]}*: *${formatLKR(t.amount)}*`
      );
    });
  }

  lines.push('');
  lines.push('_Generated with SplitLKR_');
  return lines.join('\n');
}

/**
 * Builds a CSV string of all expenses & settlements in a group (opens cleanly in Excel / Google Sheets).
 */
export function buildGroupCSV(group, expenses) {
  const memberMap = Object.fromEntries(group.members.map((m) => [m.id, m.name]));

  const headers = [
    'Date',
    'Type',
    'Description',
    'Category',
    'Split Mode',
    'Total (LKR)',
    'Paid By',
    'Split Details',
    'Notes',
  ];

  const escapeCSV = (val) => {
    const str = String(val ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const rows = expenses.map((exp) => {
    const paidByText = Object.entries(exp.paidBy || {})
      .filter(([, amt]) => amt > 0)
      .map(([id, amt]) => `${memberMap[id] || id}: ${amt.toFixed(2)}`)
      .join(' | ');

    const splitText = Object.entries(exp.splits || {})
      .filter(([, amt]) => amt > 0)
      .map(([id, amt]) => `${memberMap[id] || id}: ${amt.toFixed(2)}`)
      .join(' | ');

    return [
      formatShortDate(exp.date),
      exp.isSettlement ? 'Settlement' : 'Expense',
      exp.description,
      exp.isSettlement ? exp.paymentMethod || 'Settlement' : exp.category,
      exp.isSettlement ? 'settlement' : exp.splitType,
      Number(exp.amount || 0).toFixed(2),
      paidByText,
      splitText,
      exp.notes || '',
    ].map(escapeCSV);
  });

  return [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
}

export function triggerFileDownload(filename, content, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
