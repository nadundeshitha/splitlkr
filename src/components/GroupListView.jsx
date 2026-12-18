import React, { useMemo } from 'react';
import {
  Plus,
  Users,
  ArrowRight,
  Download,
  Upload,
  RotateCcw,
  Wallet,
  CheckCircle2,
  Cloud,
  UserPlus,
  CloudUpload,
} from 'lucide-react';
import { formatLKR } from '../lib/currency.js';
import {
  calculateMemberBalances,
  calculateGroupTotalSpend,
  simplifyDebts,
} from '../lib/debtSimplifier.js';
import { getGroupTypeMeta } from '../data/constants.js';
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
  onExportAllBackup,
  onImportBackup,
  onResetSampleData,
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

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      onImportBackup(String(reader.result || ''));
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="space-y-6 pb-24">
      {/* Hero Summary Card (shown once you have at least 1 group) */}
      {groupSummaries.length > 0 && (
        <div className="rounded-3xl bg-gradient-to-br from-teal-700 via-teal-600 to-emerald-600 p-5 sm:p-6 text-white shadow-lg shadow-teal-900/15">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-teal-100">
                Your Overall Net Balance
              </p>
              <p className="mt-1 text-3xl sm:text-4xl font-extrabold tracking-tight tabular-nums">
                {formatLKR(overallNet, { showSign: true })}
              </p>
              <p className="mt-1 text-xs text-teal-100/90">
                {overallNet > 0.01
                  ? 'Overall, friends owe you money'
                  : overallNet < -0.01
                  ? 'Overall, you owe friends money'
                  : 'All settled across your groups!'}
              </p>
            </div>
            <div className="rounded-2xl bg-white/15 p-3 backdrop-blur-sm">
              <Wallet className="w-6 h-6 text-white" />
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
          <h2 className="text-lg font-bold text-slate-900">
            {isCloudMode ? 'Your Cloud Groups' : 'Your Groups'}
          </h2>
          <p className="text-xs text-slate-500">
            {cloudLoading
              ? 'Syncing live from cloud...'
              : `${groups.length} active ${groups.length === 1 ? 'group' : 'groups'} • ${
                  isCloudMode ? 'Live real-time sync enabled' : 'Stored locally on this device'
                }`}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {isCloudMode && (
            <button
              onClick={onOpenJoinGroup}
              className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs sm:text-sm font-semibold text-indigo-700 hover:bg-indigo-100 active:scale-[0.98] transition cursor-pointer"
            >
              <UserPlus className="w-4 h-4" />
              Join Code
            </button>
          )}
          <button
            onClick={onOpenCreateGroup}
            className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-3.5 py-2 text-xs sm:text-sm font-semibold text-white shadow-sm hover:bg-teal-700 active:scale-[0.98] transition cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            New Group
          </button>
        </div>
      </div>

      {/* Cloud Promo / Local Migration Banner */}
      {!isCloudMode ? (
        <div className="rounded-2xl border border-sky-200/80 bg-sky-50/60 p-3.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sky-100 text-sky-700">
              <Cloud className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-bold text-slate-900">Want live sync with roommates?</p>
              <p className="text-[11px] text-slate-600">
                Sign in to share groups via invite code across everyone's phones.
              </p>
            </div>
          </div>
          <button
            onClick={onOpenAuth}
            className="shrink-0 rounded-xl bg-sky-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-sky-700 cursor-pointer"
          >
            Cloud Sync
          </button>
        </div>
      ) : (
        groups.length === 0 &&
        localGroupCount > 0 && (
          <div className="rounded-2xl border border-teal-200 bg-teal-50/60 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <CloudUpload className="w-5 h-5 text-teal-700 shrink-0" />
              <div>
                <p className="text-xs font-bold text-slate-900">
                  Move your {localGroupCount} local {localGroupCount === 1 ? 'group' : 'groups'} to Cloud?
                </p>
                <p className="text-[11px] text-slate-600">
                  Upload your offline trips/boarding groups so friends can join them live.
                </p>
              </div>
            </div>
            <button
              onClick={onUploadLocalToCloud}
              className="shrink-0 rounded-xl bg-teal-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-teal-700 cursor-pointer"
            >
              Upload Local Groups
            </button>
          </div>
        )
      )}

      {/* Group Cards */}
      {groupSummaries.length === 0 ? (
        <div className="rounded-3xl border border-slate-200/90 bg-white p-8 sm:p-10 text-center shadow-xs">
          <div className="mx-auto mb-3.5 flex h-14 w-14 items-center justify-center rounded-2xl bg-teal-50 text-3xl">
            🧾
          </div>
          <h3 className="text-lg font-extrabold text-slate-900">Ready to split bills in LKR</h3>
          <p className="mx-auto mt-1.5 max-w-sm text-sm text-slate-500">
            Create a group for your trip, boarding house, or dinner outing — or join a friend's
            group with an invite code.
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
            <button
              onClick={onOpenCreateGroup}
              className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-5 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-teal-700 active:scale-[0.98] transition cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Create Your First Group
            </button>
            {isCloudMode && (
              <button
                onClick={onOpenJoinGroup}
                className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-2.5 text-sm font-bold text-indigo-700 hover:bg-indigo-100 transition cursor-pointer"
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
                  className="group w-full text-left rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs hover:border-teal-300 hover:shadow-md active:scale-[0.995] transition cursor-pointer"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3.5 min-w-0">
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-slate-100 text-2xl group-hover:bg-teal-50 transition">
                        {typeMeta.emoji}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="truncate text-base font-bold text-slate-900">
                            {group.name}
                          </h3>
                          <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-600">
                            {typeMeta.label}
                          </span>
                          {group.inviteCode && (
                            <span className="shrink-0 rounded-full bg-sky-50 border border-sky-200/80 px-2 py-0.5 text-[10px] font-bold tracking-wider text-sky-700">
                              ☁️ {group.inviteCode}
                            </span>
                          )}
                        </div>

                        <p className="mt-0.5 text-xs text-slate-500">
                          {expenseCount} {expenseCount === 1 ? 'expense' : 'expenses'} • Total{' '}
                          <span className="font-semibold text-slate-700 tabular-nums">
                            {formatLKR(totalSpend, { compactDecimals: true })}
                          </span>
                        </p>

                        {/* Member Avatars */}
                        <div className="mt-2.5 flex items-center gap-2">
                          <div className="flex -space-x-1.5">
                            {group.members.slice(0, 5).map((m) => (
                              <div key={m.id} className="ring-2 ring-white rounded-full">
                                <Avatar name={m.name} color={m.color} size="xs" />
                              </div>
                            ))}
                          </div>
                          <span className="text-[11px] text-slate-500 inline-flex items-center gap-1">
                            <Users className="w-3 h-3" />
                            {group.members.length}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Right balance status */}
                    <div className="text-right shrink-0 flex flex-col items-end justify-between self-stretch">
                      {isSettled ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Settled
                        </span>
                      ) : myBalance > 0.01 ? (
                        <div>
                          <p className="text-[11px] font-medium text-emerald-600">you get back</p>
                          <p className="text-sm font-bold text-emerald-700 tabular-nums">
                            {formatLKR(myBalance, { compactDecimals: true })}
                          </p>
                        </div>
                      ) : myBalance < -0.01 ? (
                        <div>
                          <p className="text-[11px] font-medium text-rose-600">you owe</p>
                          <p className="text-sm font-bold text-rose-600 tabular-nums">
                            {formatLKR(Math.abs(myBalance), { compactDecimals: true })}
                          </p>
                        </div>
                      ) : (
                        <div>
                          <p className="text-[11px] font-medium text-slate-500">your balance</p>
                          <p className="text-sm font-bold text-slate-700">Settled</p>
                        </div>
                      )}

                      <span className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-teal-600 group-hover:translate-x-0.5 transition">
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

      {/* Local-First Backup & Restore Footer Card */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-slate-800">Local-First Data & Backups</h3>
            <p className="text-xs text-slate-500">
              All data lives safely in your browser. Export JSON anytime to back up or share.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={onExportAllBackup}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Backup JSON
            </button>
            <label className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              Import JSON
              <input type="file" accept=".json" onChange={handleFileChange} className="hidden" />
            </label>
            <button
              onClick={onResetSampleData}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-500 hover:text-teal-700 hover:border-teal-200 cursor-pointer"
              title="Load sample Sri Lanka trip & boarding data to preview"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Load Sample Trip
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
