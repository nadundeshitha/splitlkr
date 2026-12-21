import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { App as CapacitorApp } from '@capacitor/app';
import { Browser } from '@capacitor/browser';
import { Cloud, Menu, LogOut } from 'lucide-react';
import {
  loadAppData,
  saveAppData,
  validateBackupJSON,
  generateId,
} from './data/storage.js';
import { supabase } from './data/supabaseClient.js';
import {
  fetchCloudData,
  upsertCloudGroup,
  toggleCloudSimplify,
  deleteCloudGroup,
  leaveCloudGroup,
  upsertCloudExpense,
  deleteCloudExpense,
  addCloudActivity,
  joinCloudGroupByCode,
  uploadLocalGroupToCloud,
  subscribeToCloudChanges,
} from './data/cloudStorage.js';
import { formatLKR } from './lib/currency.js';
import { triggerFileDownload } from './lib/exporters.js';
import { getPaymentMethodMeta } from './data/constants.jsx';
import { usePwa } from './hooks/usePwa.js';
import { useTheme } from './hooks/useTheme.js';
import { PwaHeaderButton, PwaStatusBanner } from './components/PwaControls.jsx';
import GroupListView from './components/GroupListView.jsx';
import GroupDetailView from './components/GroupDetailView.jsx';
import AddExpenseModal from './components/AddExpenseModal.jsx';
import SettleUpModal from './components/SettleUpModal.jsx';
import CreateGroupModal from './components/CreateGroupModal.jsx';
import ShareExportModal from './components/ShareExportModal.jsx';
import AuthModal, {
  NATIVE_AUTH_REDIRECT_URL,
  PENDING_JOIN_STORAGE_KEY,
} from './components/AuthModal.jsx';
import JoinGroupModal from './components/JoinGroupModal.jsx';
import InviteFriendsModal from './components/InviteFriendsModal.jsx';
import RecurringBillsModal from './components/RecurringBillsModal.jsx';
import AppDrawer from './components/AppDrawer.jsx';

export default function App() {
  const [localData, setLocalData] = useState(() => loadAppData());
  const [cloudUser, setCloudUser] = useState(null);
  const [cloudData, setCloudData] = useState({ groups: [], expenses: [], activities: [] });
  const [cloudLoading, setCloudLoading] = useState(false);

  const [selectedGroupId, setSelectedGroupId] = useState(null);
  const [toast, setToast] = useState(null);
  const pwa = usePwa();
  const { dark, toggleDark } = useTheme();

  // Overlays & Modals state
  const [showDrawer, setShowDrawer] = useState(false);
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
  const [showRecurringModal, setShowRecurringModal] = useState(false);
  const [showExitConfirm, setShowExitConfirm] = useState(false);

  const isCloudMode = Boolean(cloudUser);
  const data = isCloudMode ? cloudData : localData;

  // Refs for reliable mobile Chrome Back-button navigation
  const homeGuardArmedRef = useRef(false);
  const allowingExitRef = useRef(false);
  const stateRef = useRef({});
  stateRef.current = {
    selectedGroupId,
    showExitConfirm,
  };

  const closeAllOverlays = useCallback(() => {
    setShowDrawer(false);
    setShowCreateGroup(false);
    setEditingGroup(null);
    setShowAddExpense(false);
    setOpenExpenseWithScan(false);
    setEditingExpense(null);
    setSettleModalTransfer(undefined);
    setShowShareExport(false);
    setShowAuthModal(false);
    setShowJoinModal(false);
    setShowInviteModal(false);
    setShowRecurringModal(false);
  }, []);

  /**
   * Arm the `#home` history entry inside a real user gesture (required by Chrome Android's
   * History Manipulation Intervention, which ignores pushState calls made before user interaction).
   */
  const ensureHomeGuardArmed = useCallback(() => {
    if (homeGuardArmedRef.current) return;
    homeGuardArmedRef.current = true;
    window.history.replaceState({ splitlkr: 'sentinel' }, '', window.location.pathname);
    window.history.pushState({ splitlkr: 'home' }, '', '#home');
  }, []);

  /**
   * Navigate into a group with a real history entry (`#group/<id>`) pushed on tap
   * so Android's Back button cleanly pops back to Home (`#home`).
   */
  const navigateToGroup = useCallback(
    (groupId) => {
      ensureHomeGuardArmed();
      setShowExitConfirm(false);
      setSelectedGroupId(groupId);
      if (window.location.hash !== `#group/${groupId}`) {
        window.history.pushState({ splitlkr: 'group', groupId }, '', `#group/${groupId}`);
      }
    },
    [ensureHomeGuardArmed]
  );

  /**
   * Return to Home screen from inside a group (keeps history cleanly aligned).
   */
  const navigateToHome = useCallback(() => {
    closeAllOverlays();
    setShowExitConfirm(false);
    if (window.location.hash.startsWith('#group/')) {
      window.history.back();
    } else {
      setSelectedGroupId(null);
    }
  }, [closeAllOverlays]);

  const showToast = useCallback((message, tone = 'success') => {
    setToast({ message, tone });
    setTimeout(() => setToast(null), 2800);
  }, []);

  useEffect(() => {
    saveAppData(localData);
  }, [localData]);

  // Initial URL query check + restore invite code after Google OAuth redirect + Back-button handler
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const joinCode = params.get('join');
    if (joinCode) {
      setPendingJoinCode(joinCode.trim().toUpperCase());
      window.history.replaceState({ splitlkr: 'sentinel' }, '', window.location.pathname);
    } else {
      const savedCode = sessionStorage.getItem(PENDING_JOIN_STORAGE_KEY);
      if (savedCode) {
        sessionStorage.removeItem(PENDING_JOIN_STORAGE_KEY);
        setPendingJoinCode(savedCode);
      }
    }

    const onFirstInteraction = () => {
      ensureHomeGuardArmed();
    };

    const handlePopState = () => {
      if (allowingExitRef.current) return;

      const hash = window.location.hash;
      const { selectedGroupId: currentGroup, showExitConfirm: exitOpen } = stateRef.current;

      // 1. If we landed on a group URL (e.g., browser Forward button)
      if (hash.startsWith('#group/')) {
        const gid = hash.slice('#group/'.length);
        setSelectedGroupId(gid || null);
        setShowExitConfirm(false);
        return;
      }

      // 2. If user was inside a group and tapped Back -> cleanly return to Home!
      if (currentGroup) {
        closeAllOverlays();
        setSelectedGroupId(null);
        setShowExitConfirm(false);
        return;
      }

      // 3. Already on Home and user tapped Back a second time while prompt is visible -> leave app
      if (exitOpen) {
        allowingExitRef.current = true;
        setShowExitConfirm(false);
        window.history.back();
        return;
      }

      // 4. On Home and tapped Back (popped from `#home` to sentinel) -> ask confirmation!
      if (!hash || hash === '#') {
        closeAllOverlays();
        setShowExitConfirm(true);
      }
    };

    window.addEventListener('pointerdown', onFirstInteraction, { once: true, passive: true });
    window.addEventListener('keydown', onFirstInteraction, { once: true });
    window.addEventListener('popstate', handlePopState);

    // Native Android hardware Back button support inside the Capacitor APK
    let nativeBackListener = null;
    if (Capacitor.isNativePlatform()) {
      CapacitorApp.addListener('backButton', () => {
        const { selectedGroupId: currentGroup, showExitConfirm: exitOpen } = stateRef.current;
        if (exitOpen) {
          CapacitorApp.exitApp();
          return;
        }
        if (currentGroup) {
          closeAllOverlays();
          setSelectedGroupId(null);
          setShowExitConfirm(false);
          return;
        }
        closeAllOverlays();
        setShowExitConfirm(true);
      }).then((handle) => {
        nativeBackListener = handle;
      });
    }

    return () => {
      window.removeEventListener('pointerdown', onFirstInteraction);
      window.removeEventListener('keydown', onFirstInteraction);
      window.removeEventListener('popstate', handlePopState);
      nativeBackListener?.remove();
    };
  }, [ensureHomeGuardArmed, closeAllOverlays]);

  const handleStayInApp = () => {
    setShowExitConfirm(false);
    if (!Capacitor.isNativePlatform()) {
      window.history.pushState({ splitlkr: 'home' }, '', '#home');
    }
  };

  const handleConfirmLeaveApp = () => {
    allowingExitRef.current = true;
    setShowExitConfirm(false);
    if (Capacitor.isNativePlatform()) {
      CapacitorApp.exitApp();
    } else {
      window.history.back();
    }
  };

  const refreshCloud = useCallback(
    async (userId) => {
      if (!supabase || !userId) return;
      setCloudLoading(true);
      try {
        const next = await fetchCloudData(userId);
        setCloudData(next);
      } catch (err) {
        console.error('Cloud sync failed:', err);
        showToast(err.message || 'Could not sync', 'error');
      } finally {
        setCloudLoading(false);
      }
    },
    [showToast]
  );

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

  // Native Android deep-link handler for Google OAuth (`online.nadundeshitha.splitlkr://auth-callback`)
  useEffect(() => {
    if (!supabase || !Capacitor.isNativePlatform()) return;

    let handledUrl = '';
    const handleAuthCallbackUrl = async (rawUrl) => {
      if (!rawUrl || rawUrl === handledUrl) return;
      if (!rawUrl.toLowerCase().startsWith(NATIVE_AUTH_REDIRECT_URL.toLowerCase())) return;
      handledUrl = rawUrl;

      // Close the Chrome Custom Tab if it is still open
      Browser.close().catch(() => {});

      try {
        const parsed = new URL(rawUrl);
        const queryParams = parsed.searchParams;
        const hashParams = new URLSearchParams(parsed.hash.replace(/^#/, ''));

        const oauthError =
          queryParams.get('error_description') ||
          hashParams.get('error_description') ||
          queryParams.get('error') ||
          hashParams.get('error');
        if (oauthError) {
          showToast(oauthError.replace(/\+/g, ' '), 'error');
          return;
        }

        const code = queryParams.get('code');
        if (code) {
          const { error: exchangeErr } = await supabase.auth.exchangeCodeForSession(code);
          if (exchangeErr) throw exchangeErr;
          setShowAuthModal(false);
          showToast('Signed in with Google');
          return;
        }

        const accessToken = hashParams.get('access_token');
        const refreshToken = hashParams.get('refresh_token');
        if (accessToken && refreshToken) {
          const { error: sessionErr } = await supabase.auth.setSession({
            access_token: accessToken,
            refresh_token: refreshToken,
          });
          if (sessionErr) throw sessionErr;
          setShowAuthModal(false);
          showToast('Signed in with Google');
        }
      } catch (err) {
        console.error('Native OAuth callback failed:', err);
        showToast(err.message || 'Could not complete Google sign-in', 'error');
      }
    };

    let urlOpenHandle = null;
    CapacitorApp.addListener('appUrlOpen', (event) => {
      handleAuthCallbackUrl(event?.url);
    }).then((handle) => {
      urlOpenHandle = handle;
    });

    // Handle cold-start launch if Android reclaimed the WebView while Chrome Custom Tab was open
    CapacitorApp.getLaunchUrl()
      .then((launch) => {
        if (launch?.url) handleAuthCallbackUrl(launch.url);
      })
      .catch(() => {});

    return () => {
      urlOpenHandle?.remove();
    };
  }, [showToast]);

  useEffect(() => {
    if (!cloudUser) return;
    const unsubscribe = subscribeToCloudChanges(() => {
      refreshCloud(cloudUser.id);
    });
    return unsubscribe;
  }, [cloudUser, refreshCloud]);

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

  const displayName =
    cloudUser?.user_metadata?.full_name ||
    cloudUser?.user_metadata?.name ||
    cloudUser?.user_metadata?.display_name ||
    cloudUser?.email?.split('@')[0] ||
    '';

  // --- Group Handlers ---
  const handleSaveGroup = async (groupObj) => {
    const exists = data.groups.some((g) => g.id === groupObj.id);
    const activityText = exists
      ? `Updated group "${groupObj.name}" (${groupObj.members.length} members)`
      : `Created group "${groupObj.name}"`;

    if (isCloudMode) {
      try {
        const saved = await upsertCloudGroup(groupObj, cloudUser.id, exists);
        await addCloudActivity(saved.id, 'group_updated', activityText);
        await refreshCloud(cloudUser.id);
        setShowCreateGroup(false);
        setEditingGroup(null);
        navigateToGroup(saved.id);
        showToast(exists ? 'Group updated' : `Created "${saved.name}"`);
      } catch (err) {
        showToast(err.message || 'Failed to save group', 'error');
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
    navigateToGroup(groupObj.id);
    showToast(exists ? 'Group updated' : `Created "${groupObj.name}"`);
  };

  const handleDeleteGroup = async (groupId) => {
    const target = data.groups.find((g) => g.id === groupId);
    if (!window.confirm(`Delete "${target?.name}" and all its expenses?`)) return;

    if (isCloudMode) {
      try {
        await deleteCloudGroup(groupId);
        await refreshCloud(cloudUser.id);
        setEditingGroup(null);
        navigateToHome();
        showToast('Group deleted');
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
    navigateToHome();
    showToast('Group deleted');
  };

  const handleLeaveGroup = async (groupId) => {
    const target = data.groups.find((g) => g.id === groupId);
    if (
      !window.confirm(
        `Leave "${target?.name}"? The group and its past balances will remain for other members.`
      )
    ) {
      return;
    }
    try {
      await leaveCloudGroup(groupId, cloudUser.id, displayName);
      await refreshCloud(cloudUser.id);
      setEditingGroup(null);
      navigateToHome();
      showToast(`Left "${target?.name}"`);
    } catch (err) {
      showToast(err.message || 'Could not leave group', 'error');
    }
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
      : `Added "${expenseObj.description}" — ${formatLKR(expenseObj.amount)}`;

    if (isCloudMode) {
      try {
        await upsertCloudExpense(expenseObj, cloudUser.id);
        await addCloudActivity(expenseObj.groupId, actType, actText);
        await refreshCloud(cloudUser.id);
        setShowAddExpense(false);
        setEditingExpense(null);
        showToast(isEditing ? 'Expense updated' : 'Expense saved');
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
    showToast(isEditing ? 'Expense updated' : 'Expense saved');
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

  // --- Settlement Handler ---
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
        showToast('Payment recorded');
      } catch (err) {
        showToast(err.message || 'Failed to record payment', 'error');
      }
      return;
    }

    setLocalData((prev) => ({
      ...prev,
      expenses: [settlementExp, ...prev.expenses],
      activities: pushActivity(prev.activities, activeGroup.id, 'settlement_added', actText),
    }));
    setSettleModalTransfer(undefined);
    showToast('Payment recorded');
  };

  const handleJoinGroup = async (inviteCode, name) => {
    const res = await joinCloudGroupByCode(inviteCode, name);
    await refreshCloud(cloudUser.id);
    setPendingJoinCode('');
    navigateToGroup(res.group_id);
    showToast(res.already_member ? `Opened "${res.group_name}"` : `Joined "${res.group_name}"`);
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
      showToast(`Uploaded ${localData.groups.length} group(s)`);
    } catch (err) {
      showToast(err.message || 'Upload failed', 'error');
    } finally {
      setCloudLoading(false);
    }
  };

  const handleExportAllBackup = () => {
    const dateStamp = new Date().toISOString().slice(0, 10);
    triggerFileDownload(
      `splitlkr-backup-${dateStamp}.json`,
      JSON.stringify(data, null, 2),
      'application/json'
    );
    showToast('Backup downloaded');
  };

  const handleImportBackup = (jsonText) => {
    const { data: imported, error } = validateBackupJSON(jsonText);
    if (error) {
      showToast(error, 'error');
      return;
    }
    if (
      !window.confirm(
        `Import ${imported.groups.length} group(s) and ${imported.expenses.length} expense(s)? This replaces local data.`
      )
    ) {
      return;
    }
    setLocalData(imported);
    if (!isCloudMode) navigateToHome();
    showToast('Backup restored');
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors">
      {/* Crisp Minimal Top Header: 3-Line Menu + Clickable SplitLKR Wordmark */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 dark:border-slate-800/80 bg-white/90 dark:bg-slate-950/90 backdrop-blur-md safe-top">
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-2 px-4 py-3">
          <div className="flex items-center gap-1.5 min-w-0">
            <button
              onClick={() => setShowDrawer(true)}
              className="rounded-xl p-2 -ml-1.5 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 active:scale-95 transition cursor-pointer"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>

            <button
              onClick={navigateToHome}
              className="rounded-lg px-1.5 py-1 text-lg font-extrabold tracking-tight text-slate-900 dark:text-white hover:opacity-80 transition cursor-pointer"
            >
              Split<span className="text-teal-600 dark:text-teal-400">LKR</span>
            </button>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <PwaHeaderButton pwa={pwa} />

            <button
              onClick={() => setShowAuthModal(true)}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold border transition cursor-pointer ${
                isCloudMode
                  ? 'bg-teal-50 dark:bg-teal-500/15 text-teal-800 dark:text-teal-300 border-teal-200 dark:border-teal-500/30'
                  : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              <Cloud className="w-3.5 h-3.5" />
              <span className="max-w-[90px] truncate">
                {isCloudMode ? displayName : 'Sign In'}
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-2xl px-4 pt-5">
        {!activeGroup ? (
          <GroupListView
            groups={data.groups}
            expenses={data.expenses}
            isCloudMode={isCloudMode}
            cloudLoading={cloudLoading}
            localGroupCount={localData.groups.length}
            onSelectGroup={navigateToGroup}
            onOpenCreateGroup={() => setShowCreateGroup(true)}
            onOpenJoinGroup={() => {
              setPendingJoinCode('');
              setShowJoinModal(true);
            }}
            onOpenAuth={() => setShowAuthModal(true)}
            onUploadLocalToCloud={handleUploadLocalToCloud}
          />
        ) : (
          <GroupDetailView
            group={activeGroup}
            expenses={activeGroupExpenses}
            activities={activeGroupActivities}
            isCloudMode={isCloudMode}
            onBack={navigateToHome}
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
            onOpenRecurringBills={() => setShowRecurringModal(true)}
            onOpenEditGroup={() => setEditingGroup(activeGroup)}
          />
        )}
      </main>

      {/* Smooth Slide-Over Left Navigation & Settings Drawer */}
      <AppDrawer
        open={showDrawer}
        groups={data.groups}
        selectedGroupId={selectedGroupId}
        dark={dark}
        onToggleDark={toggleDark}
        isCloudMode={isCloudMode}
        displayName={displayName}
        userEmail={cloudUser?.email}
        pwa={pwa}
        onGoHome={navigateToHome}
        onSelectGroup={navigateToGroup}
        onCreateGroup={() => setShowCreateGroup(true)}
        onOpenAuth={() => setShowAuthModal(true)}
        onExportBackup={handleExportAllBackup}
        onImportBackup={handleImportBackup}
        onClose={() => setShowDrawer(false)}
      />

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
          onLeaveGroup={editingGroup && isCloudMode ? handleLeaveGroup : undefined}
        />
      )}

      {showAddExpense && activeGroup && (
        <AddExpenseModal
          group={activeGroup}
          existingExpense={editingExpense}
          startWithScan={openExpenseWithScan}
          isSignedIn={isCloudMode}
          onOpenAuth={() => setShowAuthModal(true)}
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
          pendingJoinCode={pendingJoinCode}
          onClose={() => setShowAuthModal(false)}
          onRefreshCloud={() => cloudUser && refreshCloud(cloudUser.id)}
          onSignedOut={() => {
            navigateToHome();
            showToast('Signed out');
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

      {showRecurringModal && activeGroup && (
        <RecurringBillsModal
          group={activeGroup}
          onClose={() => setShowRecurringModal(false)}
          onAddExpenseFromRecurring={(exp) => handleSaveExpense(exp, false)}
        />
      )}

      {/* Leave App Confirmation Dialog (triggered when pressing Back on Home screen) */}
      {showExitConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 backdrop-blur-[2px] p-4">
          <div className="w-full max-w-xs rounded-3xl bg-white dark:bg-slate-900 p-5 shadow-2xl border border-slate-200 dark:border-slate-800 text-center space-y-4">
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
              <LogOut className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Leave SplitLKR?
              </h3>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Are you sure you want to close the app?
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                onClick={handleStayInApp}
                className="rounded-xl bg-teal-600 py-2.5 text-sm font-bold text-white hover:bg-teal-700 cursor-pointer"
              >
                Stay
              </button>
              <button
                onClick={handleConfirmLeaveApp}
                className="rounded-xl border border-slate-200 dark:border-slate-700 py-2.5 text-sm font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                Leave
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-5 left-1/2 z-50 -translate-x-1/2">
          <div
            className={`rounded-2xl px-4 py-2.5 text-xs font-bold text-white shadow-lg ${
              toast.tone === 'error'
                ? 'bg-rose-600'
                : 'bg-slate-900 dark:bg-slate-800 border border-slate-700'
            }`}
          >
            {toast.message}
          </div>
        </div>
      )}

      <PwaStatusBanner pwa={pwa} />
    </div>
  );
}
