import React, { useMemo } from 'react';
import { PieChart, TrendingUp, Award } from 'lucide-react';
import { formatLKR } from '../lib/currency.js';
import { calculateMemberBalances, calculateGroupTotalSpend } from '../lib/debtSimplifier.js';
import { EXPENSE_CATEGORIES, CategoryIcon } from '../data/constants.jsx';
import Avatar from './Avatar.jsx';

export default function InsightsTab({ group, expenses }) {
  const realExpenses = useMemo(() => expenses.filter((e) => !e.isSettlement), [expenses]);
  const totalSpend = useMemo(() => calculateGroupTotalSpend(expenses), [expenses]);
  const balances = useMemo(
    () => calculateMemberBalances(group.members, expenses),
    [group.members, expenses]
  );

  const categoryRows = useMemo(() => {
    const totals = {};
    for (const exp of realExpenses) {
      const cat = exp.category || 'general';
      totals[cat] = (totals[cat] || 0) + Number(exp.amount || 0);
    }

    return EXPENSE_CATEGORIES.map((meta) => ({
      ...meta,
      amount: totals[meta.id] || 0,
      percent: totalSpend > 0 ? ((totals[meta.id] || 0) / totalSpend) * 100 : 0,
    }))
      .filter((row) => row.amount > 0)
      .sort((a, b) => b.amount - a.amount);
  }, [realExpenses, totalSpend]);

  const topExpense = useMemo(() => {
    if (!realExpenses.length) return null;
    return [...realExpenses].sort((a, b) => Number(b.amount) - Number(a.amount))[0];
  }, [realExpenses]);

  const maxPaidOrShare = useMemo(() => {
    return Math.max(
      1,
      ...group.members.map((m) =>
        Math.max(balances[m.id]?.totalPaid || 0, balances[m.id]?.totalShare || 0)
      )
    );
  }, [group.members, balances]);

  if (realExpenses.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-10 text-center">
        <PieChart className="mx-auto w-8 h-8 text-slate-300 dark:text-slate-600" />
        <p className="mt-2.5 text-sm font-bold text-slate-700 dark:text-slate-200">
          No spending insights yet
        </p>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Add a few expenses to see your category breakdown and member spending summary.
        </p>
      </div>
    );
  }

  // Build crisp SVG donut segments
  const radius = 54;
  const circumference = 2 * Math.PI * radius;
  let offsetAcc = 0;

  const avgPerPerson = totalSpend / Math.max(1, group.members.length);

  return (
    <div className="space-y-4">
      {/* Summary KPIs */}
      <div className="grid grid-cols-3 gap-2.5">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5">
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Total Spend</p>
          <p className="mt-1 text-sm sm:text-base font-extrabold text-slate-900 dark:text-white tabular-nums">
            {formatLKR(totalSpend, { compactDecimals: true })}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5">
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Avg / Person</p>
          <p className="mt-1 text-sm sm:text-base font-extrabold text-slate-900 dark:text-white tabular-nums">
            {formatLKR(avgPerPerson, { compactDecimals: true })}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5">
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Bills Logged</p>
          <p className="mt-1 text-sm sm:text-base font-extrabold text-slate-900 dark:text-white tabular-nums">
            {realExpenses.length}
          </p>
        </div>
      </div>

      {/* Category Breakdown Card with SVG Donut */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
        <div className="flex items-center gap-2 mb-4">
          <TrendingUp className="w-4 h-4 text-teal-600 dark:text-teal-400" />
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">Spending by Category</h3>
        </div>

        <div className="flex flex-col sm:flex-row items-center gap-6">
          {/* Donut Chart */}
          <div className="relative h-36 w-36 shrink-0">
            <svg viewBox="0 0 140 140" className="h-full w-full -rotate-90">
              <circle
                cx="70"
                cy="70"
                r={radius}
                fill="none"
                className="stroke-slate-100 dark:stroke-slate-800"
                strokeWidth="16"
              />
              {categoryRows.map((row) => {
                const segLength = (row.percent / 100) * circumference;
                const dashArray = `${Math.max(2, segLength - 2)} ${circumference}`;
                const dashOffset = -offsetAcc;
                offsetAcc += segLength;
                return (
                  <circle
                    key={row.id}
                    cx="70"
                    cy="70"
                    r={radius}
                    fill="none"
                    stroke={row.hex}
                    strokeWidth="16"
                    strokeDasharray={dashArray}
                    strokeDashoffset={dashOffset}
                    strokeLinecap="butt"
                  />
                );
              })}
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-3">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Top
              </span>
              <span className="text-xs font-extrabold text-slate-900 dark:text-white truncate max-w-[90px]">
                {categoryRows[0]?.label}
              </span>
              <span className="text-[11px] font-bold text-teal-600 dark:text-teal-400 tabular-nums">
                {Math.round(categoryRows[0]?.percent || 0)}%
              </span>
            </div>
          </div>

          {/* Category Bars */}
          <div className="w-full flex-1 space-y-3">
            {categoryRows.map((row) => (
              <div key={row.id} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="h-2.5 w-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: row.hex }}
                    />
                    <CategoryIcon
                      category={row.id}
                      className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0"
                    />
                    <span className="font-semibold text-slate-800 dark:text-slate-200 truncate">
                      {row.label}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0 tabular-nums">
                    <span className="font-bold text-slate-900 dark:text-white">
                      {formatLKR(row.amount, { compactDecimals: true })}
                    </span>
                    <span className="w-9 text-right text-[11px] text-slate-400">
                      {row.percent.toFixed(0)}%
                    </span>
                  </div>
                </div>
                <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all"
                    style={{ width: `${row.percent}%`, backgroundColor: row.hex }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Paid vs Fair Share per Member */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3.5">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">Paid vs. Fair Share</h3>
          <div className="flex items-center gap-3 text-[11px] text-slate-500 dark:text-slate-400">
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-teal-600" /> Paid
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-slate-300 dark:bg-slate-600" /> Share
            </span>
          </div>
        </div>

        <div className="space-y-3.5">
          {group.members.map((m) => {
            const b = balances[m.id] || { totalPaid: 0, totalShare: 0 };
            const paidPct = (b.totalPaid / maxPaidOrShare) * 100;
            const sharePct = (b.totalShare / maxPaidOrShare) * 100;

            return (
              <div key={m.id} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <Avatar name={m.name} color={m.color} size="xs" />
                    <span className="font-semibold text-slate-800 dark:text-slate-200 truncate">
                      {m.name}
                    </span>
                  </div>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
                    Paid <strong className="text-slate-800 dark:text-slate-200">{formatLKR(b.totalPaid, { compactDecimals: true })}</strong> / Share{' '}
                    {formatLKR(b.totalShare, { compactDecimals: true })}
                  </span>
                </div>
                <div className="space-y-1">
                  <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-teal-600 transition-all"
                      style={{ width: `${paidPct}%` }}
                    />
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-slate-300 dark:bg-slate-600 transition-all"
                      style={{ width: `${sharePct}%` }}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Largest Single Expense Highlight */}
      {topExpense && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-50 dark:bg-amber-500/15 text-amber-600 dark:text-amber-400">
              <Award className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Largest Expense
              </p>
              <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                {topExpense.description}
              </p>
            </div>
          </div>
          <span className="text-sm font-extrabold text-slate-900 dark:text-white tabular-nums shrink-0">
            {formatLKR(topExpense.amount, { compactDecimals: true })}
          </span>
        </div>
      )}
    </div>
  );
}
