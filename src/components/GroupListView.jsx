import React, { useMemo } from 'react';
import {
  Plus,
  Users,
  ArrowRight,
  Wallet,
  CheckCircle2,
  Cloud,
  UserPlus,
  CloudUpload,
  ReceiptText,
} from 'lucide-react';
import { formatLKR } from '../lib/currency.js';
import {
  calculateMemberBalances,
  calculateGroupTotalSpend,
  simplifyDebts,
} from '../lib/debtSimplifier.js';
import { getGroupTypeMeta, GroupTypeIcon } from '../data/constants.jsx';
import Avatar from './Avatar.jsx';

export default function GroupListView({
  groups,
  expenses,
  isCloudMode,
  cloudLoading,
  localGroupCount,
  onSelectGroup,
  onOpenCreateGroup,
  onOpenJoinGroup,
  onOpenAuth,
  onUploadLocalToCloud,
}) {
  const groupSummaries = useMemo(() => {
    return groups.map((group) => {
      const groupExpenses = expenses.filter((e) => e.groupId === group.id);
      const balances = calculateMemberBalances(group.members, groupExpenses);
      const totalSpend = calculateGroupTotalSpend(groupExpenses);
      const transfers = simplifyDebts(group.members, groupExpenses);
      const me = group.members.find((m) => m.isMe) || group.members[0];
      const myBalance = me && balances[me.id] ? balances[me.id].netBalance : 0;

      return {
        group,
        expenseCount: groupExpenses.filter((e) => !e.isSettlement).length,
        totalSpend,
        myBalance,
        pendingTransfers: transfers.length,
      };
    });
  }, [groups, expenses]);

  const overallYouAreOwed = groupSummaries.reduce(
    (sum, g) => sum + (g.myBalance > 0.01 ? g.myBalance : 0),
    0
  );
  const overallYouOwe = groupSummaries.reduce(
    (sum, g) => sum + (g.myBalance < -0.01 ? Math.abs(g.myBalance) : 0),
    0
  );
  const overallNet = overallYouAreOwed - overallYouOwe;

  return (
    <div className="space-y-6 pb-24">
      {/* Overall Net Balance Card (shown when you have at least 1 group) */}
      {groupSummaries.length > 0 && (
        <div className="rounded-3xl bg-gradient-to-br from-teal-700 via-teal-600 to-emerald-600 p-5 sm:p-6 text-white shadow-lg shadow-teal-950/15">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-teal-100">
                Overall Net Balance
              </p>
              <p className="mt-1 text-3xl sm:text-4xl font-extrabold tracking-tight tabular-nums">
                {formatLKR(overallNet, { showSign: true })}
              </p>
              <p className="mt-1 text-xs text-teal-100/90">
                {overallNet > 0.01
                  ? 'You are owed money overall'
                  : overallNet < -0.01
                  ? 'You owe money overall'
                  : 'All settled across your groups'}
              </p>
            </div>
            <div className="rounded-2xl bg-white/15 p-3 backdrop-blur-sm">
              <Wallet className="w-5 h-5 text-white" />
            </div>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-3">
            <div className="rounded-2xl bg-white/12 px-3.5 py-2.5 backdrop-blur-sm">
              <p className="text-[11px] font-medium text-teal-100">You get back</p>
              <p className="mt-0.5 text-base sm:text-lg font-bold tabular-nums text-emerald-100">
                {formatLKR(overallYouAreOwed)}
              </p>
            </div>
            <div className="rounded-2xl bg-white/12 px-3.5 py-2.5 backdrop-blur-sm">
              <p className="text-[11px] font-medium text-teal-100">You owe</p>
              <p className="mt-0.5 text-base sm:text-lg font-bold tabular-nums text-rose-100">
                {formatLKR(overallYouOwe)}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Groups Section Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">Groups</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {cloudLoading
              ? 'Syncing...'
              : `${groups.length} ${groups.length === 1 ? 'group' : 'groups'}`}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {isCloudMode && (
            <button
              onClick={onOpenJoinGroup}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition cursor-pointer"
            >
              <UserPlus className="w-4 h-4" />
              Join
            </button>
          )}
          <button
            onClick={onOpenCreateGroup}
            className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-3.5 py-2 text-xs sm:text-sm font-semibold text-white shadow-xs hover:bg-teal-700 active:scale-[0.98] transition cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            New Group
          </button>
        </div>
      </div>

      {/* Subtle Sync Prompt or Local Upload Banner */}
      {!isCloudMode ? (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-teal-50 dark:bg-teal-500/15 text-teal-700 dark:text-teal-400">
              <Cloud className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-bold text-slate-900 dark:text-white">
                Sync with roommates and friends
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Sign in to share groups and update bills live across phones
              </p>
            </div>
          </div>
          <button
            onClick={onOpenAuth}
            className="shrink-0 rounded-xl bg-slate-900 dark:bg-teal-600 px-3 py-1.5 text-xs font-bold text-white hover:opacity-90 cursor-pointer"
          >
            Sign In
          </button>
        </div>
      ) : (
        groups.length === 0 &&
        localGroupCount > 0 && (
          <div className="rounded-2xl border border-teal-200 dark:border-teal-500/30 bg-teal-50/60 dark:bg-teal-500/10 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <CloudUpload className="w-5 h-5 text-teal-700 dark:text-teal-400 shrink-0" />
              <div>
                <p className="text-xs font-bold text-slate-900 dark:text-white">
                  Upload your {localGroupCount} saved local {localGroupCount === 1 ? 'group' : 'groups'}?
                </p>
                <p className="text-[11px] text-slate-600 dark:text-slate-400">
                  Move them to your account so friends can join via invite link.
                </p>
              </div>
            </div>
            <button
              onClick={onUploadLocalToCloud}
              className="shrink-0 rounded-xl bg-teal-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-teal-700 cursor-pointer"
            >
              Upload Groups
            </button>
          </div>
        )
      )}

      {/* Group Cards or Clean Welcome Empty State */}
      {groupSummaries.length === 0 ? (
        <div className="rounded-3xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 sm:p-10 text-center">
          <div className="mx-auto mb-4 flex h-13 w-13 items-center justify-center rounded-2xl bg-teal-50 dark:bg-teal-500/15 text-teal-700 dark:text-teal-400">
            <ReceiptText className="w-6 h-6" />
          </div>
          <h3 className="text-lg font-bold text-slate-900 dark:text-white">
            Split bills without the math
          </h3>
          <p className="mx-auto mt-1.5 max-w-sm text-sm text-slate-500 dark:text-slate-400">
            Create a group for a trip, apartment, or outing — or join an existing group using an
            invite code.
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
            <button
              onClick={onOpenCreateGroup}
              className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-teal-700 active:scale-[0.98] transition cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Create Group
            </button>
            {isCloudMode && (
              <button
                onClick={onOpenJoinGroup}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-4 py-2.5 text-sm font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition cursor-pointer"
              >
                <UserPlus className="w-4 h-4" />
                Join with Code
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {groupSummaries.map(
            ({ group, expenseCount, totalSpend, myBalance, pendingTransfers }) => {
              const typeMeta = getGroupTypeMeta(group.type);
              const isSettled = pendingTransfers === 0;

              return (
                <button
                  key={group.id}
                  onClick={() => onSelectGroup(group.id)}
                  className="group w-full text-left rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-xs hover:border-teal-400 dark:hover:border-teal-500/60 hover:shadow-md active:scale-[0.995] transition cursor-pointer"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3.5 min-w-0">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 group-hover:bg-teal-50 dark:group-hover:bg-teal-500/15 group-hover:text-teal-700 dark:group-hover:text-teal-400 transition">
                        <GroupTypeIcon type={group.type} className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="truncate text-base font-bold text-slate-900 dark:text-white">
                            {group.name}
                          </h3>
                          <span className="shrink-0 rounded-full bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">
                            {typeMeta.label}
                          </span>
                          {group.inviteCode && (
                            <span className="shrink-0 rounded-full bg-teal-50 dark:bg-teal-500/15 px-2 py-0.5 text-[10px] font-bold tracking-wider text-teal-700 dark:text-teal-300">
                              {group.inviteCode}
                            </span>
                          )}
                        </div>

                        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                          {expenseCount} {expenseCount === 1 ? 'expense' : 'expenses'} • Total{' '}
                          <span className="font-semibold text-slate-700 dark:text-slate-200 tabular-nums">
                            {formatLKR(totalSpend, { compactDecimals: true })}
                          </span>
                        </p>

                        <div className="mt-2.5 flex items-center gap-2">
                          <div className="flex -space-x-1.5">
                            {group.members.slice(0, 5).map((m) => (
                              <div
                                key={m.id}
                                className="ring-2 ring-white dark:ring-slate-900 rounded-full"
                              >
                                <Avatar name={m.name} color={m.color} size="xs" />
                              </div>
                            ))}
                          </div>
                          <span className="text-[11px] text-slate-500 dark:text-slate-400 inline-flex items-center gap-1">
                            <Users className="w-3 h-3" />
                            {group.members.length}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="text-right shrink-0 flex flex-col items-end justify-between self-stretch">
                      {isSettled ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 dark:bg-emerald-500/15 px-2.5 py-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Settled
                        </span>
                      ) : myBalance > 0.01 ? (
                        <div>
                          <p className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                            you get back
                          </p>
                          <p className="text-sm font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
                            {formatLKR(myBalance, { compactDecimals: true })}
                          </p>
                        </div>
                      ) : myBalance < -0.01 ? (
                        <div>
                          <p className="text-[11px] font-medium text-rose-600 dark:text-rose-400">
                            you owe
                          </p>
                          <p className="text-sm font-bold text-rose-600 dark:text-rose-400 tabular-nums">
                            {formatLKR(Math.abs(myBalance), { compactDecimals: true })}
                          </p>
                        </div>
                      ) : (
                        <div>
                          <p className="text-[11px] font-medium text-slate-400">your balance</p>
                          <p className="text-sm font-bold text-slate-700 dark:text-slate-300">Settled</p>
                        </div>
                      )}

                      <span className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-teal-600 dark:text-teal-400 group-hover:translate-x-0.5 transition">
                        Open <ArrowRight className="w-3.5 h-3.5" />
                      </span>
                    </div>
                  </div>
                </button>
              );
            }
          )}
        </div>
      )}
    </div>
  );
}
