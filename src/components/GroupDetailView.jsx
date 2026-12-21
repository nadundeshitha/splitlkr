import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Plus,
  Handshake,
  Share2,
  Settings,
  Search,
  Shuffle,
  CheckCircle2,
  ArrowRight,
  SlidersHorizontal,
  Receipt,
  Scale,
  PieChart,
  History,
  X,
  UserPlus,
  ScanLine,
  Repeat,
  Landmark,
  Copy,
  Check,
  AlertTriangle,
} from 'lucide-react';
import { formatLKR } from '../lib/currency.js';
import {
  calculateMemberBalances,
  simplifyDebts,
  calculateDirectDebts,
  calculateGroupTotalSpend,
} from '../lib/debtSimplifier.js';
import { EXPENSE_CATEGORIES, getGroupTypeMeta, GroupTypeIcon } from '../data/constants.jsx';
import { getDueRecurringCount } from './RecurringBillsModal.jsx';
import Avatar from './Avatar.jsx';
import ExpenseCard from './ExpenseCard.jsx';
import ActivityFeed from './ActivityFeed.jsx';
import InsightsTab from './InsightsTab.jsx';

export default function GroupDetailView({
  group,
  expenses,
  activities,
  isCloudMode,
  onBack,
  onToggleSimplify,
  onOpenAddExpense,
  onOpenScanBill,
  onEditExpense,
  onDeleteExpense,
  onOpenSettleUp,
  onOpenShareExport,
  onOpenInviteFriends,
  onOpenRecurringBills,
  onOpenEditGroup,
}) {
  const [activeTab, setActiveTab] = useState('expenses'); // 'expenses' | 'balances' | 'insights' | 'activity'
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [memberFilter, setMemberFilter] = useState('all');
  const [showFilters, setShowFilters] = useState(false);
  const [copiedPaymentKey, setCopiedPaymentKey] = useState('');

  const handleCopyPaymentInfo = async (key, text) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopiedPaymentKey(key);
    setTimeout(() => setCopiedPaymentKey(''), 1800);
  };

  const memberMap = useMemo(
    () => Object.fromEntries(group.members.map((m) => [m.id, m])),
    [group.members]
  );

  const totalSpend = useMemo(() => calculateGroupTotalSpend(expenses), [expenses]);
  const balances = useMemo(
    () => calculateMemberBalances(group.members, expenses),
    [group.members, expenses]
  );
  const simplifiedTransfers = useMemo(
    () => simplifyDebts(group.members, expenses),
    [group.members, expenses]
  );
  const directTransfers = useMemo(
    () => calculateDirectDebts(group.members, expenses),
    [group.members, expenses]
  );

  const activeTransfers = group.simplifyDebts ? simplifiedTransfers : directTransfers;
  const savedCount = Math.max(0, directTransfers.length - simplifiedTransfers.length);

  const me = group.members.find((m) => m.isMe) || group.members[0];
  const myBalance = me && balances[me.id] ? balances[me.id].netBalance : 0;
  const dueRecurring = getDueRecurringCount(group.id);

  const filteredExpenses = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...expenses]
      .sort((a, b) => new Date(b.date) - new Date(a.date))
      .filter((exp) => {
        if (q) {
          const hay = `${exp.description} ${exp.notes || ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        if (categoryFilter !== 'all') {
          if (categoryFilter === 'settlement') {
            if (!exp.isSettlement) return false;
          } else {
            if (exp.isSettlement || exp.category !== categoryFilter) return false;
          }
        }
        if (memberFilter !== 'all') {
          const involved =
            Number(exp.paidBy?.[memberFilter] || 0) > 0 ||
            Number(exp.splits?.[memberFilter] || 0) > 0;
          if (!involved) return false;
        }
        return true;
      });
  }, [expenses, searchQuery, categoryFilter, memberFilter]);

  const typeMeta = getGroupTypeMeta(group.type);
  const hasActiveFilters = searchQuery || categoryFilter !== 'all' || memberFilter !== 'all';

  return (
    <div className="space-y-5 pb-28">
      {/* Top Group Action Bar */}
      <div className="flex items-center justify-between gap-2">
        <button
          onClick={onBack}
          className="inline-flex items-center gap-1.5 rounded-xl px-2.5 py-2 text-sm font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Groups
        </button>

        <div className="flex items-center gap-1.5">
          {isCloudMode && group.inviteCode && (
            <button
              onClick={onOpenInviteFriends}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              <UserPlus className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
              Invite
            </button>
          )}
          <button
            onClick={onOpenRecurringBills}
            className="relative inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            title="Monthly recurring bills"
          >
            <Repeat className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
            <span className="hidden sm:inline">Monthly</span>
            {dueRecurring > 0 && (
              <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-teal-600 px-1 text-[10px] font-bold text-white">
                {dueRecurring}
              </span>
            )}
          </button>
          <button
            onClick={onOpenShareExport}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            title="Share summary or export CSV"
          >
            <Share2 className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Share</span>
          </button>
          <button
            onClick={onOpenEditGroup}
            className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            title="Group settings"
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Group Summary Card */}
      <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 p-5 shadow-xs">
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-teal-50 dark:bg-teal-500/15 text-teal-700 dark:text-teal-400">
            <GroupTypeIcon type={group.type} className="w-6 h-6" />
          </div>
          <div className="min-w-0">
            <h1 className="truncate text-xl font-extrabold text-slate-900 dark:text-white">
              {group.name}
            </h1>
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                {typeMeta.label}
              </span>
              <span className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {group.members.map((m) => m.name.split(' ')[0]).join(', ')}
              </span>
            </div>
          </div>
        </div>

        {/* Stats Row */}
        <div className="mt-4 grid grid-cols-2 gap-3">
          <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/70 p-3 border border-slate-100 dark:border-slate-800">
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Total Spend</p>
            <p className="mt-0.5 text-lg font-extrabold text-slate-900 dark:text-white tabular-nums">
              {formatLKR(totalSpend, { compactDecimals: true })}
            </p>
          </div>
          <div
            className={`rounded-2xl p-3 border ${
              myBalance > 0.01
                ? 'bg-emerald-50/70 dark:bg-emerald-500/10 border-emerald-200/70 dark:border-emerald-500/25'
                : myBalance < -0.01
                ? 'bg-rose-50/70 dark:bg-rose-500/10 border-rose-200/70 dark:border-rose-500/25'
                : 'bg-slate-50 dark:bg-slate-800/70 border-slate-100 dark:border-slate-800'
            }`}
          >
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Your Balance</p>
            <p
              className={`mt-0.5 text-lg font-extrabold tabular-nums ${
                myBalance > 0.01
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : myBalance < -0.01
                  ? 'text-rose-600 dark:text-rose-400'
                  : 'text-slate-700 dark:text-slate-300'
              }`}
            >
              {Math.abs(myBalance) < 0.01
                ? 'Settled'
                : formatLKR(myBalance, { showSign: true, compactDecimals: true })}
            </p>
          </div>
        </div>

        {/* Optional Group Budget Progress Bar */}
        {group.budget > 0 && (() => {
          const pct = (totalSpend / group.budget) * 100;
          const remaining = group.budget - totalSpend;
          const isOver = remaining < 0;
          const isWarn = !isOver && pct >= 80;

          return (
            <div className="mt-3.5 rounded-2xl border border-slate-100 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/50 p-3 space-y-1.5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-200">
                  {(isOver || isWarn) && (
                    <AlertTriangle
                      className={`w-3.5 h-3.5 ${
                        isOver ? 'text-rose-500' : 'text-amber-500'
                      }`}
                    />
                  )}
                  Budget: {formatLKR(group.budget, { compactDecimals: true })}
                </span>
                <span
                  className={`font-bold tabular-nums ${
                    isOver
                      ? 'text-rose-600 dark:text-rose-400'
                      : isWarn
                      ? 'text-amber-600 dark:text-amber-400'
                      : 'text-teal-700 dark:text-teal-400'
                  }`}
                >
                  {isOver
                    ? `Over by ${formatLKR(Math.abs(remaining), { compactDecimals: true })}`
                    : `${formatLKR(remaining, { compactDecimals: true })} left (${Math.round(pct)}%)`}
                </span>
              </div>
              <div className="h-2 w-full rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all ${
                    isOver ? 'bg-rose-500' : isWarn ? 'bg-amber-500' : 'bg-teal-600'
                  }`}
                  style={{ width: `${Math.min(100, pct)}%` }}
                />
              </div>
            </div>
          );
        })()}

        {/* Primary Action Buttons */}
        <div className="mt-4 grid grid-cols-3 gap-2">
          <button
            onClick={onOpenAddExpense}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-teal-600 px-3 py-2.5 text-xs sm:text-sm font-bold text-white shadow-xs hover:bg-teal-700 active:scale-[0.98] transition cursor-pointer"
          >
            <Plus className="w-4 h-4 shrink-0" />
            <span>Add Expense</span>
          </button>
          <button
            onClick={onOpenScanBill}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-900 dark:bg-slate-700 px-3 py-2.5 text-xs sm:text-sm font-bold text-white hover:opacity-90 active:scale-[0.98] transition cursor-pointer"
          >
            <ScanLine className="w-4 h-4 shrink-0" />
            <span>Scan Receipt</span>
          </button>
          <button
            onClick={() => onOpenSettleUp(null)}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-emerald-200 dark:border-emerald-500/30 bg-emerald-50 dark:bg-emerald-500/15 px-3 py-2.5 text-xs sm:text-sm font-bold text-emerald-800 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-500/25 active:scale-[0.98] transition cursor-pointer"
          >
            <Handshake className="w-4 h-4 shrink-0" />
            <span>Settle Up</span>
          </button>
        </div>
      </div>

      {/* Solo Cloud Group Invite Nudge */}
      {isCloudMode && group.inviteCode && group.members.length === 1 && (
        <div className="rounded-2xl border border-teal-200 dark:border-teal-500/30 bg-teal-50/60 dark:bg-teal-500/10 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-100 dark:bg-teal-500/20 text-teal-700 dark:text-teal-300">
              <UserPlus className="w-5 h-5" />
            </div>
            <div>
              <p className="text-sm font-bold text-slate-900 dark:text-white">
                Invite your group members
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                Share code <strong className="tracking-wider">{group.inviteCode}</strong> or send the
                invite link so friends appear here automatically.
              </p>
            </div>
          </div>
          <button
            onClick={onOpenInviteFriends}
            className="shrink-0 rounded-xl bg-teal-600 px-4 py-2 text-xs font-bold text-white hover:bg-teal-700 cursor-pointer"
          >
            Share Invite
          </button>
        </div>
      )}

      {/* 4 Clean Navigation Tabs */}
      <div className="grid grid-cols-4 rounded-2xl bg-slate-200/70 dark:bg-slate-800/80 p-1">
        {[
          { id: 'expenses', label: 'Expenses', Icon: Receipt },
          { id: 'balances', label: 'Balances', Icon: Scale },
          { id: 'insights', label: 'Insights', Icon: PieChart },
          { id: 'activity', label: 'Activity', Icon: History },
        ].map(({ id, label, Icon }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              onClick={() => setActiveTab(id)}
              className={`flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-bold transition cursor-pointer ${
                active
                  ? 'bg-white dark:bg-slate-900 text-teal-700 dark:text-teal-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: EXPENSES */}
      {activeTab === 'expenses' && (
        <div className="space-y-3">
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search expenses or notes..."
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 pl-9 pr-8 py-2 text-sm text-slate-800 dark:text-white placeholder:text-slate-400 focus:border-teal-500 focus:outline-none"
                />
                {searchQuery && (
                  <button
                    onClick={() => setSearchQuery('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
              <button
                onClick={() => setShowFilters((p) => !p)}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition cursor-pointer ${
                  showFilters || hasActiveFilters
                    ? 'border-teal-400 bg-teal-50 dark:bg-teal-500/15 text-teal-800 dark:text-teal-300'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <SlidersHorizontal className="w-4 h-4" />
                Filter
              </button>
            </div>

            {showFilters && (
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
                    Category
                  </label>
                  <select
                    value={categoryFilter}
                    onChange={(e) => setCategoryFilter(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs font-medium text-slate-800 dark:text-white focus:border-teal-500 focus:outline-none"
                  >
                    <option value="all">All Categories</option>
                    {EXPENSE_CATEGORIES.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.label}
                      </option>
                    ))}
                    <option value="settlement">Settlements Only</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
                    Member
                  </label>
                  <select
                    value={memberFilter}
                    onChange={(e) => setMemberFilter(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs font-medium text-slate-800 dark:text-white focus:border-teal-500 focus:outline-none"
                  >
                    <option value="all">Everyone</option>
                    {group.members.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name}
                      </option>
                    ))}
                  </select>
                </div>
                {hasActiveFilters && (
                  <button
                    onClick={() => {
                      setSearchQuery('');
                      setCategoryFilter('all');
                      setMemberFilter('all');
                    }}
                    className="sm:col-span-2 text-xs font-semibold text-teal-600 dark:text-teal-400 hover:underline text-right cursor-pointer"
                  >
                    Clear filters
                  </button>
                )}
              </div>
            )}
          </div>

          {filteredExpenses.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center">
              <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                {hasActiveFilters ? 'No matching expenses' : 'No expenses yet'}
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {hasActiveFilters
                  ? 'Try clearing your search or filters.'
                  : 'Add an expense manually or scan a receipt photo to get started.'}
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {filteredExpenses.map((exp) => (
                <ExpenseCard
                  key={exp.id}
                  expense={exp}
                  members={group.members}
                  onEdit={onEditExpense}
                  onDelete={onDeleteExpense}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: BALANCES */}
      {activeTab === 'balances' && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <div className="mt-0.5 rounded-xl bg-teal-50 dark:bg-teal-500/15 p-2 text-teal-700 dark:text-teal-400">
                  <Shuffle className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Simplify Group Debts
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {group.simplifyDebts
                      ? savedCount > 0
                        ? `Reduced ${directTransfers.length} transfers down to ${simplifiedTransfers.length}.`
                        : 'Automatically finds the fewest payments needed.'
                      : `Showing ${directTransfers.length} direct person-to-person debts.`}
                  </p>
                </div>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={group.simplifyDebts}
                onClick={() => onToggleSimplify(group.id)}
                className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition cursor-pointer ${
                  group.simplifyDebts ? 'bg-teal-600' : 'bg-slate-300 dark:bg-slate-700'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition ${
                    group.simplifyDebts ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>
          </div>

          <div className="space-y-2.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 px-1">
              Who Pays Whom ({activeTransfers.length})
            </h3>

            {activeTransfers.length === 0 ? (
              <div className="rounded-2xl border border-emerald-200 dark:border-emerald-500/25 bg-emerald-50/60 dark:bg-emerald-500/10 p-6 text-center">
                <CheckCircle2 className="mx-auto w-7 h-7 text-emerald-600 dark:text-emerald-400" />
                <p className="mt-2 text-sm font-bold text-emerald-900 dark:text-emerald-200">
                  All settled up
                </p>
                <p className="text-xs text-emerald-700 dark:text-emerald-400">
                  No pending payments in this group.
                </p>
              </div>
            ) : (
              activeTransfers.map((t, idx) => {
                const fromMember = memberMap[t.from];
                const toMember = memberMap[t.to];
                const payKey = `${t.from}-${t.to}-${idx}`;
                const payInfo = toMember?.paymentInfo?.trim();

                return (
                  <div
                    key={payKey}
                    className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 shadow-xs space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Avatar name={fromMember?.name} color={fromMember?.color} size="sm" />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 text-sm font-bold text-slate-900 dark:text-white flex-wrap">
                            <span className="truncate">{fromMember?.name}</span>
                            <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            <span className="truncate text-teal-700 dark:text-teal-400">
                              {toMember?.name}
                            </span>
                          </div>
                          <p className="text-xs font-bold text-rose-600 dark:text-rose-400 tabular-nums mt-0.5">
                            owes {formatLKR(t.amount)}
                          </p>
                        </div>
                      </div>

                      <button
                        onClick={() =>
                          onOpenSettleUp({
                            fromId: t.from,
                            toId: t.to,
                            amount: t.amount,
                          })
                        }
                        className="shrink-0 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-700 active:scale-[0.98] transition cursor-pointer"
                      >
                        Settle
                      </button>
                    </div>

                    {payInfo && (
                      <div className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700/70 px-3 py-2 text-xs">
                        <div className="flex items-center gap-2 min-w-0 text-slate-600 dark:text-slate-300">
                          <Landmark className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400 shrink-0" />
                          <span className="truncate font-medium">{payInfo}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleCopyPaymentInfo(payKey, payInfo)}
                          className="inline-flex items-center gap-1 shrink-0 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-2 py-1 text-[11px] font-bold text-slate-700 dark:text-slate-200 hover:border-teal-400 hover:text-teal-700 dark:hover:text-teal-400 cursor-pointer"
                        >
                          {copiedPaymentKey === payKey ? (
                            <>
                              <Check className="w-3 h-3 text-emerald-600" />
                              Copied
                            </>
                          ) : (
                            <>
                              <Copy className="w-3 h-3" />
                              Copy
                            </>
                          )}
                        </button>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>

          <div className="space-y-2.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 px-1">
              Member Breakdown
            </h3>
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden">
              {group.members.map((m) => {
                const b = balances[m.id];
                return (
                  <div key={m.id} className="flex items-center justify-between gap-3 p-3.5">
                    <div className="flex items-center gap-3 min-w-0">
                      <Avatar name={m.name} color={m.color} size="md" />
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                          {m.name}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                          Paid {formatLKR(b.totalPaid, { compactDecimals: true })} • Share{' '}
                          {formatLKR(b.totalShare, { compactDecimals: true })}
                        </p>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      {b.netBalance > 0.01 ? (
                        <>
                          <p className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                            gets back
                          </p>
                          <p className="text-sm font-extrabold text-emerald-700 dark:text-emerald-400 tabular-nums">
                            {formatLKR(b.netBalance, { compactDecimals: true })}
                          </p>
                        </>
                      ) : b.netBalance < -0.01 ? (
                        <>
                          <p className="text-[10px] font-semibold text-rose-600 dark:text-rose-400">
                            owes
                          </p>
                          <p className="text-sm font-extrabold text-rose-600 dark:text-rose-400 tabular-nums">
                            {formatLKR(Math.abs(b.netBalance), { compactDecimals: true })}
                          </p>
                        </>
                      ) : (
                        <span className="rounded-full bg-slate-100 dark:bg-slate-800 px-2.5 py-1 text-xs font-semibold text-slate-600 dark:text-slate-400">
                          Settled
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: INSIGHTS */}
      {activeTab === 'insights' && <InsightsTab group={group} expenses={expenses} />}

      {/* TAB 4: ACTIVITY */}
      {activeTab === 'activity' && <ActivityFeed activities={activities} />}

      {/* Thumb-Friendly Floating Quick-Add Button */}
      <button
        type="button"
        onClick={onOpenAddExpense}
        aria-label="Add Expense"
        title="Add Expense"
        className="fixed bottom-6 right-5 sm:right-8 z-30 flex h-14 w-14 items-center justify-center rounded-2xl bg-teal-600 text-white shadow-lg shadow-teal-900/30 hover:bg-teal-700 active:scale-95 transition cursor-pointer"
        style={{ marginBottom: 'env(safe-area-inset-bottom)' }}
      >
        <Plus className="w-6 h-6 stroke-[2.5]" />
      </button>
    </div>
  );
}
