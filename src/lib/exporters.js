import { formatLKR, formatShortDate } from './currency.js';
import {
  calculateMemberBalances,
  simplifyDebts,
  calculateDirectDebts,
  calculateGroupTotalSpend,
} from './debtSimplifier.js';

/**
 * Generates a concise, clean, professional WhatsApp settlement message
 * with only essential details (and recipient bank details if saved).
 */
export function buildWhatsAppSummary(group, expenses, useSimplified = true) {
  const memberMap = Object.fromEntries(group.members.map((m) => [m.id, m]));
  const realExpenses = expenses.filter((e) => !e.isSettlement);
  const totalSpend = calculateGroupTotalSpend(expenses);
  const balances = calculateMemberBalances(group.members, expenses);
  const transfers = useSimplified
    ? simplifyDebts(group.members, expenses)
    : calculateDirectDebts(group.members, expenses);

  const lines = [];
  lines.push(`*${group.name}* — Expense Summary`);
  lines.push(`Total: *${formatLKR(totalSpend)}* (${realExpenses.length} ${realExpenses.length === 1 ? 'bill' : 'bills'})`);

  if (group.budget > 0) {
    const remaining = group.budget - totalSpend;
    lines.push(
      remaining >= 0
        ? `Budget: ${formatLKR(group.budget, { compactDecimals: true })} (${formatLKR(remaining, { compactDecimals: true })} left)`
        : `Budget: ${formatLKR(group.budget, { compactDecimals: true })} (over by ${formatLKR(Math.abs(remaining), { compactDecimals: true })})`
    );
  }

  lines.push('');

  if (transfers.length === 0) {
    lines.push('*Status:* All settled — no payments due.');
  } else {
    lines.push('*Payments Due*');
    transfers.forEach((t, idx) => {
      const fromName = memberMap[t.from]?.name || 'Member';
      const toMember = memberMap[t.to];
      const toName = toMember?.name || 'Member';
      lines.push(`${idx + 1}. ${fromName} -> ${toName}: *${formatLKR(t.amount)}*`);
      if (toMember?.paymentInfo?.trim()) {
        lines.push(`   Pay to: ${toMember.paymentInfo.trim()}`);
      }
    });
  }

  lines.push('');
  lines.push('*Net Balances*');
  for (const m of group.members) {
    const b = balances[m.id];
    const amt =
      Math.abs(b.netBalance) < 0.01
        ? 'Settled'
        : formatLKR(b.netBalance, { showSign: true, compactDecimals: true });
    lines.push(`- ${m.name}: ${amt}`);
  }

  lines.push('');
  lines.push('Shared via SplitLKR');
  return lines.join('\n');
}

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
