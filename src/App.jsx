import React, { useCallback, useEffect, useState } from 'react';
import { ReceiptText, Cloud, CloudOff } from 'lucide-react';
import {
  loadAppData,
  saveAppData,
  resetToSampleData,
  validateBackupJSON,
  generateId,
} from './data/storage.js';
import { supabase } from './data/supabaseClient.js';
import {
  fetchCloudData,
  upsertCloudGroup,
  toggleCloudSimplify,
  deleteCloudGroup,
  upsertCloudExpense,
  deleteCloudExpense,
  addCloudActivity,
  joinCloudGroupByCode,
  uploadLocalGroupToCloud,
  subscribeToCloudChanges,
} from './data/cloudStorage.js';
import { formatLKR } from './lib/currency.js';
import { triggerFileDownload } from './lib/exporters.js';
import { getPaymentMethodMeta } from './data/constants.js';
import { usePwa } from './hooks/usePwa.js';
import { PwaHeaderButton, PwaStatusBanner } from './components/PwaControls.jsx';
import GroupListView from './components/GroupListView.jsx';
import GroupDetailView from './components/GroupDetailView.jsx';
import AddExpenseModal from './components/AddExpenseModal.jsx';
import SettleUpModal from './components/SettleUpModal.jsx';
import CreateGroupModal from './components/CreateGroupModal.jsx';
import ShareExportModal from './components/ShareExportModal.jsx';
import AuthModal from './components/AuthModal.jsx';
import JoinGroupModal from './components/JoinGroupModal.jsx';
import InviteFriendsModal from './components/InviteFriendsModal.jsx';

export default function App() {
  // Local-first state (always preserved offline)
  const [localData, setLocalData] = useState(() => loadAppData());

  // Cloud Sync state (active when user signs into Supabase)
  const [cloudUser, setCloudUser] = useState(null);
  const [cloudData, setCloudData] = useState({ groups: [], expenses: [], activities: [] });
  const [cloudLoading, setCloudLoading] = useState(false);

  const [selectedGroupId, setSelectedGroupId] = useState(null);
  const [toast, setToast] = useState(null);
  const pwa = usePwa();

  // Modals state
  const [showCreateGroup, setShowCreateGroup] = useState(false);
  const [editingGroup, setEditingGroup] = useState(null);
  const [showAddExpense, setShowAddExpense] = useState(false);
  const [openExpenseWithScan, setOpenExpenseWithScan] = useState(false);
  const [editingExpense, setEditingExpense] = useState(null);
  const [settleModalTransfer, setSettleModalTransfer] = useState(undefined);
  const [showShareExport, setShowShareExport] = useState(false);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [showJoinModal, setShowJoinModal] = useState(false);
  const [pendingJoinCode, setPendingJoinCode] = useState('');
  const [showInviteModal, setShowInviteModal] = useState(false);

  const isCloudMode = Boolean(cloudUser);
  const data = isCloudMode ? cloudData : localData;

  const showToast = useCallback((message, tone = 'success') => {
    setToast({ message, tone });
    setTimeout(() => setToast(null), 3000);
  }, []);

  // Persist local mode changes automatically to localStorage
  useEffect(() => {
    saveAppData(localData);
  }, [localData]);

  // Detect `/?join=CODE` invite links on initial page load
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const joinCode = params.get('join');
    if (joinCode) {
      setPendingJoinCode(joinCode.trim().toUpperCase());
      // Clean URL without reloading
      window.history.replaceState({}, '', window.location.pathname);
    }
  }, []);

  // Refresh cloud data helper
  const refreshCloud = useCallback(
    async (userId) => {
      if (!supabase || !userId) return;
      setCloudLoading(true);
      try {
        const next = await fetchCloudData(userId);
        setCloudData(next);
      } catch (err) {
        console.error('Cloud sync failed:', err);
        showToast(err.message || 'Could not sync from cloud', 'error');
      } finally {
        setCloudLoading(false);
      }
    },
    [showToast]
  );

  // Listen for Supabase Auth session changes
  useEffect(() => {
    if (!supabase) return;

    supabase.auth.getSession().then(({ data: sessionData }) => {
      const u = sessionData?.session?.user || null;
      setCloudUser(u);
      if (u) refreshCloud(u.id);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      const u = session?.user || null;
      setCloudUser(u);
      if (u) {
        refreshCloud(u.id);
      } else {
        setCloudData({ groups: [], expenses: [], activities: [] });
      }
    });

    return () => {
      listener?.subscription?.unsubscribe();
    };
  }, [refreshCloud]);

  // Subscribe to Realtime Postgres updates whenever signed in
  useEffect(() => {
    if (!cloudUser) return;
    const unsubscribe = subscribeToCloudChanges(() => {
      refreshCloud(cloudUser.id);
    });
    return unsubscribe;
  }, [cloudUser, refreshCloud]);

  // Auto-open Join modal (or Auth modal first) when visiting an invite link `/?join=CODE`
  useEffect(() => {
    if (!pendingJoinCode) return;
    if (cloudUser) {
      setShowJoinModal(true);
    } else {
      setShowAuthModal(true);
      showToast(`Sign in to join group ${pendingJoinCode}`);
    }
  }, [pendingJoinCode, cloudUser, showToast]);

  const activeGroup = data.groups.find((g) => g.id === selectedGroupId) || null;
  const activeGroupExpenses = activeGroup
    ? data.expenses.filter((e) => e.groupId === activeGroup.id)
    : [];
  const activeGroupActivities = activeGroup
    ? data.activities
        .filter((a) => a.groupId === activeGroup.id)
        .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
    : [];

  const pushActivity = (activities, groupId, type, text) => [
    {
      id: generateId('act'),
      groupId,
      type,
      text,
      timestamp: new Date().toISOString(),
    },
    ...activities,
  ];

  // --- Group Handlers ---
  const handleSaveGroup = async (groupObj) => {
    const exists = data.groups.some((g) => g.id === groupObj.id);
    const activityText = exists
      ? `Updated group "${groupObj.name}" (${groupObj.members.length} members)`
      : `Created group "${groupObj.name}" with ${groupObj.members.length} members`;

    if (isCloudMode) {
      try {
        const saved = await upsertCloudGroup(groupObj, cloudUser.id, exists);
        await addCloudActivity(saved.id, 'group_updated', activityText);
        await refreshCloud(cloudUser.id);
        setShowCreateGroup(false);
        setEditingGroup(null);
        setSelectedGroupId(saved.id);
        showToast(exists ? 'Cloud group updated' : `Created cloud group "${saved.name}"`);
      } catch (err) {
        showToast(err.message || 'Failed to save cloud group', 'error');
      }
      return;
    }

    setLocalData((prev) => ({
      ...prev,
      groups: exists
        ? prev.groups.map((g) => (g.id === groupObj.id ? groupObj : g))
        : [groupObj, ...prev.groups],
      activities: pushActivity(prev.activities, groupObj.id, 'group_updated', activityText),
    }));
    setShowCreateGroup(false);
    setEditingGroup(null);
    setSelectedGroupId(groupObj.id);
    showToast(exists ? 'Group updated' : `Created "${groupObj.name}"`);
  };

  const handleDeleteGroup = async (groupId) => {
    const target = data.groups.find((g) => g.id === groupId);
    if (!window.confirm(`Delete "${target?.name}" and all its expenses? This cannot be undone.`)) {
      return;
    }

    if (isCloudMode) {
      try {
        await deleteCloudGroup(groupId);
        await refreshCloud(cloudUser.id);
        setEditingGroup(null);
        setSelectedGroupId(null);
        showToast('Cloud group deleted');
      } catch (err) {
        showToast(err.message || 'Failed to delete group', 'error');
      }
      return;
    }

    setLocalData((prev) => ({
      ...prev,
      groups: prev.groups.filter((g) => g.id !== groupId),
      expenses: prev.expenses.filter((e) => e.groupId !== groupId),
      activities: prev.activities.filter((a) => a.groupId !== groupId),
    }));
    setEditingGroup(null);
    setSelectedGroupId(null);
    showToast('Group deleted');
  };

  const handleToggleSimplify = async (groupId) => {
    const target = data.groups.find((g) => g.id === groupId);
    if (!target) return;

    if (isCloudMode) {
      const next = !target.simplifyDebts;
      setCloudData((prev) => ({
        ...prev,
        groups: prev.groups.map((g) => (g.id === groupId ? { ...g, simplifyDebts: next } : g)),
      }));
      try {
        await toggleCloudSimplify(groupId, next);
      } catch (err) {
        showToast(err.message || 'Could not update setting', 'error');
        refreshCloud(cloudUser.id);
      }
      return;
    }

    setLocalData((prev) => ({
      ...prev,
      groups: prev.groups.map((g) =>
        g.id === groupId ? { ...g, simplifyDebts: !g.simplifyDebts } : g
      ),
    }));
  };

  // --- Expense Handlers ---
  const handleSaveExpense = async (expenseObj, isEditing) => {
    const actType = isEditing ? 'expense_edited' : 'expense_added';
    const actText = isEditing
      ? `Edited "${expenseObj.description}" — ${formatLKR(expenseObj.amount)}`
      : `Added "${expenseObj.description}" — ${formatLKR(expenseObj.amount)} (${expenseObj.splitType})`;

    if (isCloudMode) {
      try {
        await upsertCloudExpense(expenseObj, cloudUser.id);
        await addCloudActivity(expenseObj.groupId, actType, actText);
        await refreshCloud(cloudUser.id);
        setShowAddExpense(false);
        setEditingExpense(null);
        showToast(isEditing ? 'Expense synced!' : 'Expense synced live!');
      } catch (err) {
        showToast(err.message || 'Failed to save expense', 'error');
      }
      return;
    }

    setLocalData((prev) => ({
      ...prev,
      expenses: isEditing
        ? prev.expenses.map((e) => (e.id === expenseObj.id ? expenseObj : e))
        : [expenseObj, ...prev.expenses],
      activities: pushActivity(prev.activities, expenseObj.groupId, actType, actText),
    }));
    setShowAddExpense(false);
    setEditingExpense(null);
    showToast(isEditing ? 'Expense updated' : 'Expense added!');
  };

  const handleDeleteExpense = async (expenseId) => {
    const exp = data.expenses.find((e) => e.id === expenseId);
    if (!exp) return;
    if (!window.confirm(`Delete "${exp.description}" (${formatLKR(exp.amount)})?`)) return;

    const actText = `Deleted "${exp.description}" — ${formatLKR(exp.amount)}`;

    if (isCloudMode) {
      try {
        await deleteCloudExpense(expenseId);
        await addCloudActivity(exp.groupId, 'expense_deleted', actText);
        await refreshCloud(cloudUser.id);
        showToast('Expense deleted');
      } catch (err) {
        showToast(err.message || 'Failed to delete expense', 'error');
      }
      return;
    }

    setLocalData((prev) => ({
      ...prev,
      expenses: prev.expenses.filter((e) => e.id !== expenseId),
      activities: pushActivity(prev.activities, exp.groupId, 'expense_deleted', actText),
    }));
    showToast('Expense deleted');
  };

  // --- Settle Up Handler ---
  const handleSaveSettlement = async ({ fromId, toId, amount, paymentMethod, notes, date }) => {
    if (!activeGroup) return;
    const fromName = activeGroup.members.find((m) => m.id === fromId)?.name || 'Member';
    const toName = activeGroup.members.find((m) => m.id === toId)?.name || 'Member';
    const methodLabel = getPaymentMethodMeta(paymentMethod).label;

    const settlementExp = {
      id: generateId('settle'),
      groupId: activeGroup.id,
      description: `${fromName} settled with ${toName}`,
      amount,
      category: 'general',
      splitType: 'settlement',
      paymentMethod,
      paidBy: { [fromId]: amount },
      splits: { [toId]: amount },
      date,
      notes,
      isSettlement: true,
    };

    const actText = `${fromName} paid ${toName} ${formatLKR(amount)} (${methodLabel})`;

    if (isCloudMode) {
      try {
        await upsertCloudExpense(settlementExp, cloudUser.id);
        await addCloudActivity(activeGroup.id, 'settlement_added', actText);
        await refreshCloud(cloudUser.id);
        setSettleModalTransfer(undefined);
        showToast('Settlement synced!');
      } catch (err) {
        showToast(err.message || 'Failed to record settlement', 'error');
      }
      return;
    }

    setLocalData((prev) => ({
      ...prev,
      expenses: [settlementExp, ...prev.expenses],
      activities: pushActivity(prev.activities, activeGroup.id, 'settlement_added', actText),
    }));
    setSettleModalTransfer(undefined);
    showToast('Settlement recorded!');
  };

  // --- Cloud Join & Local->Cloud Upload ---
  const handleJoinGroup = async (inviteCode, displayName) => {
    const res = await joinCloudGroupByCode(inviteCode, displayName);
    await refreshCloud(cloudUser.id);
    setPendingJoinCode('');
    setSelectedGroupId(res.group_id);
    showToast(
      res.already_member
        ? `Opened "${res.group_name}"`
        : `Joined "${res.group_name}"!`
    );
  };

  const handleUploadLocalToCloud = async () => {
    if (!cloudUser) return;
    setCloudLoading(true);
    try {
      for (const grp of localData.groups) {
        const grpExps = localData.expenses.filter((e) => e.groupId === grp.id);
        await uploadLocalGroupToCloud(grp, grpExps, cloudUser.id);
      }
      await refreshCloud(cloudUser.id);
      showToast(`Uploaded ${localData.groups.length} group(s) to Cloud Sync!`);
    } catch (err) {
      showToast(err.message || 'Upload failed', 'error');
    } finally {
      setCloudLoading(false);
    }
  };

  // --- Backup / Import Handlers ---
  const handleExportAllBackup = () => {
    const dateStamp = new Date().toISOString().slice(0, 10);
    triggerFileDownload(
      `splitlkr-backup-${dateStamp}.json`,
      JSON.stringify(data, null, 2),
      'application/json'
    );
    showToast('Backup JSON downloaded');
  };

  const handleImportBackup = (jsonText) => {
    const { data: imported, error } = validateBackupJSON(jsonText);
    if (error) {
      showToast(error, 'error');
      return;
    }
    if (
      !window.confirm(
        `Import ${imported.groups.length} group(s) and ${imported.expenses.length} expense(s)? This will replace your local offline data.`
      )
    ) {
      return;
    }
    setLocalData(imported);
    if (!isCloudMode) setSelectedGroupId(null);
    showToast('Backup restored to local storage!');
  };

  const handleResetSampleData = () => {
    if (
      localData.groups.length > 0 &&
      !window.confirm('Replace your current local groups with the sample Sri Lanka trip & boarding data?')
    ) {
      return;
    }
    const seed = resetToSampleData();
    setLocalData(seed);
    if (!isCloudMode) setSelectedGroupId(null);
    showToast('Sample trip loaded');
  };

  const displayName =
    cloudUser?.user_metadata?.display_name || cloudUser?.email?.split('@')[0] || '';

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Sticky Top Navbar */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-md safe-top">
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-2 px-4 py-3">
          <button
            onClick={() => setSelectedGroupId(null)}
            className="flex items-center gap-2.5 cursor-pointer min-w-0"
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-teal-600 to-emerald-600 text-white shadow-sm">
              <ReceiptText className="w-5 h-5" />
            </div>
            <div className="text-left min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-base font-extrabold tracking-tight text-slate-900">
                  Split<span className="text-teal-600">LKR</span>
                </span>
                <span className="rounded-md bg-teal-50 px-1.5 py-0.5 text-[10px] font-bold text-teal-700 border border-teal-200/70">
                  PWA
                </span>
              </div>
              <p className="text-[10px] font-medium text-slate-400 leading-none truncate">
                Trips & Roommates • Sri Lankan Rupees
              </p>
            </div>
          </button>

          <div className="flex items-center gap-1.5 shrink-0">
            {/* Cloud Sync Button */}
            <button
              onClick={() => setShowAuthModal(true)}
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold border transition cursor-pointer ${
                isCloudMode
                  ? 'bg-sky-50 text-sky-700 border-sky-200 hover:bg-sky-100'
                  : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
              }`}
              title={isCloudMode ? `Signed in as ${cloudUser.email}` : 'Sign in for Cloud Sync'}
            >
              {isCloudMode ? (
                <>
                  <Cloud className="w-3.5 h-3.5 text-sky-600" />
                  <span className="hidden sm:inline max-w-[80px] truncate">{displayName}</span>
                  <span className="sm:hidden">Synced</span>
                </>
              ) : (
                <>
                  <CloudOff className="w-3 h-3 text-slate-400" />
                  <span>Cloud</span>
                </>
              )}
            </button>

            <PwaHeaderButton pwa={pwa} />
          </div>
        </div>
      </header>

      {/* Main Content Container (Mobile-First Centered Column) */}
      <main className="mx-auto max-w-2xl px-4 pt-5">
        {!activeGroup ? (
          <GroupListView
            groups={data.groups}
            expenses={data.expenses}
            isCloudMode={isCloudMode}
            cloudLoading={cloudLoading}
            localGroupCount={localData.groups.length}
            onSelectGroup={(id) => setSelectedGroupId(id)}
            onOpenCreateGroup={() => setShowCreateGroup(true)}
            onOpenJoinGroup={() => {
              setPendingJoinCode('');
              setShowJoinModal(true);
            }}
            onOpenAuth={() => setShowAuthModal(true)}
            onUploadLocalToCloud={handleUploadLocalToCloud}
            onExportAllBackup={handleExportAllBackup}
            onImportBackup={handleImportBackup}
            onResetSampleData={handleResetSampleData}
          />
        ) : (
          <GroupDetailView
            group={activeGroup}
            expenses={activeGroupExpenses}
            activities={activeGroupActivities}
            isCloudMode={isCloudMode}
            onBack={() => setSelectedGroupId(null)}
            onToggleSimplify={handleToggleSimplify}
            onOpenAddExpense={() => {
              setEditingExpense(null);
              setOpenExpenseWithScan(false);
              setShowAddExpense(true);
            }}
            onOpenScanBill={() => {
              setEditingExpense(null);
              setOpenExpenseWithScan(true);
              setShowAddExpense(true);
            }}
            onEditExpense={(exp) => {
              setEditingExpense(exp);
              setOpenExpenseWithScan(false);
              setShowAddExpense(true);
            }}
            onDeleteExpense={handleDeleteExpense}
            onOpenSettleUp={(transfer) => setSettleModalTransfer(transfer)}
            onOpenShareExport={() => setShowShareExport(true)}
            onOpenInviteFriends={() => setShowInviteModal(true)}
            onOpenEditGroup={() => setEditingGroup(activeGroup)}
          />
        )}
      </main>

      {/* Modals */}
      {(showCreateGroup || editingGroup) && (
        <CreateGroupModal
          existingGroup={editingGroup}
          isCloudMode={isCloudMode}
          defaultMemberName={displayName || 'You'}
          onClose={() => {
            setShowCreateGroup(false);
            setEditingGroup(null);
          }}
          onSave={handleSaveGroup}
          onDeleteGroup={editingGroup ? handleDeleteGroup : undefined}
        />
      )}

      {showAddExpense && activeGroup && (
        <AddExpenseModal
          group={activeGroup}
          existingExpense={editingExpense}
          startWithScan={openExpenseWithScan}
          onClose={() => {
            setShowAddExpense(false);
            setOpenExpenseWithScan(false);
            setEditingExpense(null);
          }}
          onSave={handleSaveExpense}
        />
      )}

      {settleModalTransfer !== undefined && activeGroup && (
        <SettleUpModal
          group={activeGroup}
          initialTransfer={settleModalTransfer}
          onClose={() => setSettleModalTransfer(undefined)}
          onSave={handleSaveSettlement}
        />
      )}

      {showShareExport && activeGroup && (
        <ShareExportModal
          group={activeGroup}
          expenses={activeGroupExpenses}
          onClose={() => setShowShareExport(false)}
        />
      )}

      {showAuthModal && (
        <AuthModal
          user={cloudUser}
          onClose={() => setShowAuthModal(false)}
          onRefreshCloud={() => cloudUser && refreshCloud(cloudUser.id)}
          onSignedOut={() => {
            setSelectedGroupId(null);
            showToast('Signed out — back to Local Mode');
          }}
        />
      )}

      {showJoinModal && cloudUser && (
        <JoinGroupModal
          initialCode={pendingJoinCode}
          defaultName={displayName}
          onClose={() => {
            setShowJoinModal(false);
            setPendingJoinCode('');
          }}
          onJoin={handleJoinGroup}
        />
      )}

      {showInviteModal && activeGroup && (
        <InviteFriendsModal
          group={activeGroup}
          onClose={() => setShowInviteModal(false)}
        />
      )}

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-5 left-1/2 z-50 -translate-x-1/2">
          <div
            className={`rounded-2xl px-4 py-2.5 text-xs font-bold text-white shadow-lg ${
              toast.tone === 'error' ? 'bg-rose-600' : 'bg-slate-900'
            }`}
          >
            {toast.message}
          </div>
        </div>
      )}

      {/* PWA Update / Offline-Ready Banner */}
      <PwaStatusBanner pwa={pwa} />
    </div>
  );
}
