import { formatLKR, formatShortDate } from './currency.js';
import {
  calculateMemberBalances,
  simplifyDebts,
  calculateDirectDebts,
  calculateGroupTotalSpend,
} from './debtSimplifier.js';
import { getCategoryMeta } from '../data/constants.jsx';

/**
 * Generates and downloads a clean, printable PDF statement for a group.
 * Dynamically imports jsPDF + autoTable only on click so the main app stays fast!
 */
export async function downloadGroupStatementPDF(group, expenses) {
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([
    import('jspdf'),
    import('jspdf-autotable'),
  ]);

  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 40;

  const memberMap = Object.fromEntries(group.members.map((m) => [m.id, m]));
  const realExpenses = [...expenses]
    .filter((e) => !e.isSettlement)
    .sort((a, b) => new Date(b.date) - new Date(a.date));
  const totalSpend = calculateGroupTotalSpend(expenses);
  const balances = calculateMemberBalances(group.members, expenses);
  const transfers = group.simplifyDebts
    ? simplifyDebts(group.members, expenses)
    : calculateDirectDebts(group.members, expenses);

  // Header Accent Bar
  doc.setFillColor(15, 118, 110); // teal-700
  doc.rect(0, 0, pageWidth, 8, 'F');

  // Title & Metadata
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(20);
  doc.setTextColor(15, 23, 42);
  doc.text(group.name, margin, 44);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(100, 116, 139);
  const dateGenerated = new Date().toLocaleDateString('en-LK', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  doc.text(`Expense Statement  •  Generated ${dateGenerated}`, margin, 62);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 118, 110);
  doc.text('SplitLKR', pageWidth - margin, 44, { align: 'right' });

  // Summary Strip
  const summaryTop = 78;
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(margin, summaryTop, pageWidth - margin * 2, 50, 6, 6, 'FD');

  const cols = group.budget > 0 ? 4 : 3;
  const colWidth = (pageWidth - margin * 2) / cols;

  const drawStat = (idx, label, value) => {
    const x = margin + idx * colWidth + 14;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(100, 116, 139);
    doc.text(label, x, summaryTop + 18);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11.5);
    doc.setTextColor(15, 23, 42);
    doc.text(value, x, summaryTop + 36);
  };

  drawStat(0, 'TOTAL SPEND', formatLKR(totalSpend, { compactDecimals: true }));
  drawStat(1, 'BILLS LOGGED', String(realExpenses.length));
  drawStat(2, 'MEMBERS', String(group.members.length));
  if (group.budget > 0) {
    drawStat(3, 'BUDGET', formatLKR(group.budget, { compactDecimals: true }));
  }

  let cursorY = summaryTop + 72;

  // Section 1: Settlement Transfers
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(15, 23, 42);
  doc.text(
    group.simplifyDebts ? 'Settlement Plan (Simplified)' : 'Settlement Plan (Direct)',
    margin,
    cursorY
  );
  cursorY += 10;

  if (transfers.length === 0) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(5, 150, 105);
    doc.text('All members are settled up. No payments due.', margin, cursorY + 12);
    cursorY += 32;
  } else {
    autoTable(doc, {
      startY: cursorY,
      margin: { left: margin, right: margin },
      head: [['From', 'To', 'Amount (LKR)', 'Recipient Payment Details']],
      body: transfers.map((t) => [
        memberMap[t.from]?.name || 'Member',
        memberMap[t.to]?.name || 'Member',
        formatLKR(t.amount),
        memberMap[t.to]?.paymentInfo?.trim() || '—',
      ]),
      theme: 'grid',
      headStyles: { fillColor: [15, 118, 110], textColor: 255, fontSize: 9, fontStyle: 'bold' },
      styles: { fontSize: 9, cellPadding: 6, textColor: [30, 41, 59] },
      columnStyles: { 2: { halign: 'right', fontStyle: 'bold' } },
    });
    cursorY = doc.lastAutoTable.finalY + 24;
  }

  // Section 2: Member Balances
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(15, 23, 42);
  doc.text('Member Balances', margin, cursorY);

  autoTable(doc, {
    startY: cursorY + 10,
    margin: { left: margin, right: margin },
    head: [['Member', 'Total Paid', 'Fair Share', 'Net Balance']],
    body: group.members.map((m) => {
      const b = balances[m.id] || { totalPaid: 0, totalShare: 0, netBalance: 0 };
      return [
        m.name,
        formatLKR(b.totalPaid),
        formatLKR(b.totalShare),
        Math.abs(b.netBalance) < 0.01 ? 'Settled' : formatLKR(b.netBalance, { showSign: true }),
      ];
    }),
    theme: 'striped',
    headStyles: { fillColor: [30, 41, 59], textColor: 255, fontSize: 9, fontStyle: 'bold' },
    styles: { fontSize: 9, cellPadding: 6, textColor: [30, 41, 59] },
    columnStyles: {
      1: { halign: 'right' },
      2: { halign: 'right' },
      3: { halign: 'right', fontStyle: 'bold' },
    },
  });

  cursorY = doc.lastAutoTable.finalY + 24;

  // Section 3: All Expenses
  if (realExpenses.length > 0) {
    if (cursorY > doc.internal.pageSize.getHeight() - 120) {
      doc.addPage();
      cursorY = 48;
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(15, 23, 42);
    doc.text('Expense History', margin, cursorY);

    autoTable(doc, {
      startY: cursorY + 10,
      margin: { left: margin, right: margin },
      head: [['Date', 'Description', 'Category', 'Paid By', 'Amount (LKR)']],
      body: realExpenses.map((exp) => {
        const paidNames = Object.entries(exp.paidBy || {})
          .filter(([, amt]) => amt > 0)
          .map(([id]) => memberMap[id]?.name || id)
          .join(', ');
        return [
          formatShortDate(exp.date),
          exp.description,
          getCategoryMeta(exp.category).label,
          paidNames || '—',
          formatLKR(exp.amount),
        ];
      }),
      theme: 'striped',
      headStyles: { fillColor: [30, 41, 59], textColor: 255, fontSize: 9, fontStyle: 'bold' },
      styles: { fontSize: 8.5, cellPadding: 5.5, textColor: [30, 41, 59] },
      columnStyles: { 4: { halign: 'right', fontStyle: 'bold' } },
    });
  }

  // Page Footer on every page
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    const h = doc.internal.pageSize.getHeight();
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(148, 163, 184);
    doc.text('Generated by SplitLKR', margin, h - 24);
    doc.text(`Page ${i} of ${totalPages}`, pageWidth - margin, h - 24, { align: 'right' });
  }

  const slug = group.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  doc.save(`splitlkr-${slug}-statement.pdf`);
}
