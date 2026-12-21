import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Plus,
  Handshake,
  Share2,
  Settings,
  Search,
  Sparkles,
  CheckCircle2,
  ArrowRight,
  SlidersHorizontal,
  Receipt,
  Scale,
  History,
  X,
  UserPlus,
  Camera,
} from 'lucide-react';
import { formatLKR } from '../lib/currency.js';
import {
  calculateMemberBalances,
  simplifyDebts,
  calculateDirectDebts,
  calculateGroupTotalSpend,
} from '../lib/debtSimplifier.js';
import { EXPENSE_CATEGORIES, getGroupTypeMeta } from '../data/constants.js';
import Avatar from './Avatar.jsx';
import ExpenseCard from './ExpenseCard.jsx';
import ActivityFeed from './ActivityFeed.jsx';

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
  onOpenEditGroup,
}) {
  const [activeTab, setActiveTab] = useState('expenses'); // 'expenses' | 'balances' | 'activity'
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [memberFilter, setMemberFilter] = useState('all');
  const [showFilters, setShowFilters] = useState(false);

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
      {/* Top Group Header */}
      <div className="flex items-center justify-between gap-2">
        <button
          onClick={onBack}
          className="inline-flex items-center gap-1.5 rounded-xl px-2.5 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-200/70 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Groups
        </button>

        <div className="flex items-center gap-1.5">
          {isCloudMode && group.inviteCode && (
            <button
              onClick={onOpenInviteFriends}
              className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs font-semibold text-indigo-800 hover:bg-indigo-100 cursor-pointer"
            >
              <UserPlus className="w-3.5 h-3.5" />
              Invite
            </button>
          )}
          <button
            onClick={onOpenShareExport}
            className="inline-flex items-center gap-1.5 rounded-xl border border-teal-200 bg-teal-50 px-3 py-2 text-xs font-semibold text-teal-800 hover:bg-teal-100 cursor-pointer"
          >
            <Share2 className="w-3.5 h-3.5" />
            WhatsApp / Export
          </button>
          <button
            onClick={onOpenEditGroup}
            className="rounded-xl border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-100 cursor-pointer"
            title="Edit group & members"
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Group Hero Banner */}
      <div className="rounded-3xl bg-white border border-slate-200/90 p-5 shadow-xs">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="flex h-13 w-13 shrink-0 items-center justify-center rounded-2xl bg-teal-50 text-3xl">
              {typeMeta.emoji}
            </div>
            <div className="min-w-0">
              <h1 className="truncate text-xl font-extrabold text-slate-900">{group.name}</h1>
              <div className="mt-1 flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                  {typeMeta.label}
                </span>
                <span className="text-xs text-slate-500">
                  {group.members.map((m) => m.name.split(' ')[0]).join(', ')}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Stats Row */}
        <div className="mt-4 grid grid-cols-2 gap-3">
          <div className="rounded-2xl bg-slate-50 p-3 border border-slate-100">
            <p className="text-[11px] font-medium text-slate-500">Total Group Spend</p>
            <p className="mt-0.5 text-lg font-extrabold text-slate-900 tabular-nums">
              {formatLKR(totalSpend, { compactDecimals: true })}
            </p>
          </div>
          <div
            className={`rounded-2xl p-3 border ${
              myBalance > 0.01
                ? 'bg-emerald-50/70 border-emerald-200/70'
                : myBalance < -0.01
                ? 'bg-rose-50/70 border-rose-200/70'
                : 'bg-slate-50 border-slate-100'
            }`}
          >
            <p className="text-[11px] font-medium text-slate-500">Your Net Balance</p>
            <p
              className={`mt-0.5 text-lg font-extrabold tabular-nums ${
                myBalance > 0.01
                  ? 'text-emerald-700'
                  : myBalance < -0.01
                  ? 'text-rose-600'
                  : 'text-slate-700'
              }`}
            >
              {Math.abs(myBalance) < 0.01 ? 'Settled' : formatLKR(myBalance, { showSign: true, compactDecimals: true })}
            </p>
          </div>
        </div>

        {/* Primary Action Buttons */}
        <div className="mt-4 grid grid-cols-3 gap-2">
          <button
            onClick={onOpenAddExpense}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-teal-600 px-3 py-2.5 text-xs sm:text-sm font-bold text-white shadow-sm hover:bg-teal-700 active:scale-[0.98] transition cursor-pointer"
          >
            <Plus className="w-4 h-4 shrink-0" />
            <span>Add Bill</span>
          </button>
          <button
            onClick={onOpenScanBill}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-teal-600 px-3 py-2.5 text-xs sm:text-sm font-bold text-white shadow-sm hover:opacity-95 active:scale-[0.98] transition cursor-pointer"
          >
            <Camera className="w-4 h-4 shrink-0" />
            <span>Scan AI</span>
          </button>
          <button
            onClick={() => onOpenSettleUp(null)}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-xs sm:text-sm font-bold text-emerald-800 hover:bg-emerald-100 active:scale-[0.98] transition cursor-pointer"
          >
            <Handshake className="w-4 h-4 shrink-0" />
            <span>Settle Up</span>
          </button>
        </div>
      </div>

      {/* Solo Cloud Group Invite Nudge */}
      {isCloudMode && group.inviteCode && group.members.length === 1 && (
        <div className="rounded-2xl border border-indigo-200 bg-indigo-50/70 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-100 text-indigo-700">
              <UserPlus className="w-5 h-5" />
            </div>
            <div>
              <p className="text-sm font-bold text-indigo-950">Waiting for your friends to join!</p>
              <p className="text-xs text-indigo-700">
                Share invite code <strong className="tracking-wider">{group.inviteCode}</strong> or
                send the WhatsApp link so they appear here live.
              </p>
            </div>
          </div>
          <button
            onClick={onOpenInviteFriends}
            className="shrink-0 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-700 cursor-pointer"
          >
            Share Invite Link
          </button>
        </div>
      )}

      {/* Tabs */}
      <div className="grid grid-cols-3 rounded-2xl bg-slate-200/70 p-1">
        {[
          { id: 'expenses', label: 'Expenses', count: expenses.length, Icon: Receipt },
          { id: 'balances', label: 'Balances', count: activeTransfers.length, Icon: Scale },
          { id: 'activity', label: 'Activity', count: activities.length, Icon: History },
        ].map(({ id, label, count, Icon }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              onClick={() => setActiveTab(id)}
              className={`flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs sm:text-sm font-bold transition cursor-pointer ${
                active
                  ? 'bg-white text-teal-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{label}</span>
              <span
                className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                  active ? 'bg-teal-100 text-teal-800' : 'bg-slate-300/60 text-slate-600'
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: EXPENSES */}
      {activeTab === 'expenses' && (
        <div className="space-y-3">
          {/* Search & Filter Bar */}
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search bills, notes, places..."
                  className="w-full rounded-xl border border-slate-200 bg-white pl-9 pr-8 py-2 text-sm text-slate-800 placeholder:text-slate-400 focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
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
                    ? 'border-teal-300 bg-teal-50 text-teal-800'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                <SlidersHorizontal className="w-4 h-4" />
                Filter
              </button>
            </div>

            {showFilters && (
              <div className="rounded-2xl border border-slate-200 bg-white p-3 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                    Category
                  </label>
                  <select
                    value={categoryFilter}
                    onChange={(e) => setCategoryFilter(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-800 focus:border-teal-500 focus:outline-none"
                  >
                    <option value="all">All Categories</option>
                    {EXPENSE_CATEGORIES.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.emoji} {cat.label}
                      </option>
                    ))}
                    <option value="settlement">🤝 Settlements Only</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                    Person Involved
                  </label>
                  <select
                    value={memberFilter}
                    onChange={(e) => setMemberFilter(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-800 focus:border-teal-500 focus:outline-none"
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
                    className="sm:col-span-2 text-xs font-semibold text-teal-700 hover:underline text-right cursor-pointer"
                  >
                    Clear all filters
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Expense List */}
          {filteredExpenses.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-8 text-center">
              <p className="text-sm font-semibold text-slate-700">
                {hasActiveFilters ? 'No matching expenses found' : 'No expenses yet'}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {hasActiveFilters
                  ? 'Try clearing your search or category filter.'
                  : 'Tap "Add Expense" to split your first bill in LKR.'}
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

      {/* TAB 2: BALANCES & DEBT SIMPLIFICATION */}
      {activeTab === 'balances' && (
        <div className="space-y-4">
          {/* Simplify Group Debts Toggle Card */}
          <div className="rounded-2xl border border-teal-200/80 bg-teal-50/50 p-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <div className="mt-0.5 rounded-xl bg-teal-100 p-2 text-teal-700">
                  <Sparkles className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">Simplify Group Debts</h3>
                  <p className="text-xs text-slate-600">
                    {group.simplifyDebts
                      ? savedCount > 0
                        ? `Active — reduced ${directTransfers.length} transfers down to ${simplifiedTransfers.length} (saved ${savedCount}!).`
                        : 'Active — automatically finds the fewest transfers needed.'
                      : `Off — showing ${directTransfers.length} direct person-to-person debts.`}
                  </p>
                </div>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={group.simplifyDebts}
                onClick={() => onToggleSimplify(group.id)}
                className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition cursor-pointer ${
                  group.simplifyDebts ? 'bg-teal-600' : 'bg-slate-300'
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

          {/* Suggested Transfers */}
          <div className="space-y-2.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 px-1">
              Who Pays Whom ({activeTransfers.length})
            </h3>

            {activeTransfers.length === 0 ? (
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-6 text-center">
                <CheckCircle2 className="mx-auto w-8 h-8 text-emerald-600" />
                <p className="mt-2 text-sm font-bold text-emerald-900">Everyone is settled up!</p>
                <p className="text-xs text-emerald-700">No pending payments in this group.</p>
              </div>
            ) : (
              activeTransfers.map((t, idx) => {
                const fromMember = memberMap[t.from];
                const toMember = memberMap[t.to];
                return (
                  <div
                    key={`${t.from}-${t.to}-${idx}`}
                    className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Avatar name={fromMember?.name} color={fromMember?.color} size="sm" />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 text-sm font-bold text-slate-900 flex-wrap">
                          <span className="truncate">{fromMember?.name}</span>
                          <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span className="truncate text-teal-700">{toMember?.name}</span>
                        </div>
                        <p className="text-xs font-bold text-rose-600 tabular-nums mt-0.5">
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
                );
              })
            )}
          </div>

          {/* Individual Member Summary */}
          <div className="space-y-2.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 px-1">
              Member Breakdown
            </h3>
            <div className="rounded-2xl border border-slate-200 bg-white divide-y divide-slate-100 overflow-hidden">
              {group.members.map((m) => {
                const b = balances[m.id];
                return (
                  <div key={m.id} className="flex items-center justify-between gap-3 p-3.5">
                    <div className="flex items-center gap-3 min-w-0">
                      <Avatar name={m.name} color={m.color} size="md" />
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-slate-900 truncate">{m.name}</p>
                        <p className="text-[11px] text-slate-500 tabular-nums">
                          Paid {formatLKR(b.totalPaid, { compactDecimals: true })} • Share{' '}
                          {formatLKR(b.totalShare, { compactDecimals: true })}
                        </p>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      {b.netBalance > 0.01 ? (
                        <>
                          <p className="text-[10px] font-semibold text-emerald-600">gets back</p>
                          <p className="text-sm font-extrabold text-emerald-700 tabular-nums">
                            {formatLKR(b.netBalance, { compactDecimals: true })}
                          </p>
                        </>
                      ) : b.netBalance < -0.01 ? (
                        <>
                          <p className="text-[10px] font-semibold text-rose-600">owes</p>
                          <p className="text-sm font-extrabold text-rose-600 tabular-nums">
                            {formatLKR(Math.abs(b.netBalance), { compactDecimals: true })}
                          </p>
                        </>
                      ) : (
                        <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">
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

      {/* TAB 3: ACTIVITY FEED */}
      {activeTab === 'activity' && <ActivityFeed activities={activities} />}
    </div>
  );
}
