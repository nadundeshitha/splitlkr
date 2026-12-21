import React from 'react';
import {
  X,
  ReceiptText,
  Home,
  Moon,
  Sun,
  Cloud,
  Download,
  Upload,
  Smartphone,
  ChevronRight,
  Plus,
} from 'lucide-react';
import { GroupTypeIcon } from '../data/constants.jsx';

export default function AppDrawer({
  open,
  groups,
  selectedGroupId,
  dark,
  onToggleDark,
  isCloudMode,
  displayName,
  userEmail,
  pwa,
  onGoHome,
  onSelectGroup,
  onCreateGroup,
  onOpenAuth,
  onExportBackup,
  onImportBackup,
  onClose,
}) {
  if (!open) return null;

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      onImportBackup(String(reader.result || ''));
      onClose();
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="fixed inset-0 z-50 flex">
      {/* Backdrop */}
      <div
        onClick={onClose}
        className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs transition-opacity"
      />

      {/* Left Slide-Over Drawer */}
      <aside className="relative z-10 flex h-full w-76 max-w-[84vw] flex-col bg-white dark:bg-slate-900 shadow-2xl border-r border-slate-200/80 dark:border-slate-800 safe-top">
        {/* Drawer Header */}
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 px-4 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-teal-600 text-white">
              <ReceiptText className="w-4 h-4" />
            </div>
            <div>
              <span className="text-base font-extrabold tracking-tight text-slate-900 dark:text-white">
                Split<span className="text-teal-600 dark:text-teal-400">LKR</span>
              </span>
              <p className="text-[10px] text-slate-400 leading-none">Expense Splitter</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
            aria-label="Close menu"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Menu Content */}
        <div className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
          {/* Navigation */}
          <div className="space-y-1">
            <button
              onClick={() => {
                onGoHome();
                onClose();
              }}
              className={`w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition cursor-pointer ${
                !selectedGroupId
                  ? 'bg-teal-50 dark:bg-teal-500/15 text-teal-700 dark:text-teal-300'
                  : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Home className="w-4 h-4" />
              All Groups
            </button>

            <button
              onClick={() => {
                onClose();
                onCreateGroup();
              }}
              className="w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
            >
              <Plus className="w-4 h-4 text-teal-600 dark:text-teal-400" />
              New Group
            </button>
          </div>

          {/* Quick Group Switcher */}
          {groups.length > 0 && (
            <div className="space-y-1">
              <p className="px-3 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Your Groups
              </p>
              {groups.map((g) => {
                const active = selectedGroupId === g.id;
                return (
                  <button
                    key={g.id}
                    onClick={() => {
                      onSelectGroup(g.id);
                      onClose();
                    }}
                    className={`w-full flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-xs font-semibold transition cursor-pointer ${
                      active
                        ? 'bg-teal-50 dark:bg-teal-500/15 text-teal-700 dark:text-teal-300'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <GroupTypeIcon type={g.type} className="w-4 h-4 shrink-0" />
                      <span className="truncate">{g.name}</span>
                    </span>
                    <ChevronRight className="w-3.5 h-3.5 opacity-50 shrink-0" />
                  </button>
                );
              })}
            </div>
          )}

          {/* Settings & Preferences */}
          <div className="space-y-1.5 border-t border-slate-100 dark:border-slate-800 pt-4">
            <p className="px-3 text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-2">
              Settings
            </p>

            {/* Account & Sync */}
            <button
              onClick={() => {
                onClose();
                onOpenAuth();
              }}
              className="w-full flex items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-left hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <Cloud className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0" />
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                    {isCloudMode ? displayName || 'Account' : 'Sign In to Sync'}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    {isCloudMode ? userEmail : 'Share groups live across devices'}
                  </p>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
            </button>

            {/* Dark Mode Switch */}
            <div className="flex items-center justify-between rounded-xl px-3 py-2.5">
              <div className="flex items-center gap-3">
                {dark ? (
                  <Moon className="w-4 h-4 text-slate-500 dark:text-slate-400" />
                ) : (
                  <Sun className="w-4 h-4 text-slate-500 dark:text-slate-400" />
                )}
                <span className="text-xs font-bold text-slate-800 dark:text-slate-100">
                  Dark Mode
                </span>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={dark}
                onClick={onToggleDark}
                className={`relative inline-flex h-5 w-9 items-center rounded-full transition cursor-pointer ${
                  dark ? 'bg-teal-600' : 'bg-slate-300 dark:bg-slate-700'
                }`}
              >
                <span
                  className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition ${
                    dark ? 'translate-x-4.5' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>

            {/* Install App (only when install prompt is available) */}
            {pwa.canInstall && (
              <button
                onClick={async () => {
                  await pwa.promptInstall();
                  onClose();
                }}
                className="w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-xs font-bold text-teal-700 dark:text-teal-400 hover:bg-teal-50 dark:hover:bg-teal-500/10 transition cursor-pointer"
              >
                <Smartphone className="w-4 h-4" />
                Install App on Device
              </button>
            )}

            {/* Data Backup & Restore */}
            <div className="px-3 pt-2 space-y-2">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Data Backup
              </p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => {
                    onExportBackup();
                    onClose();
                  }}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Export
                </button>
                <label className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  Import
                  <input type="file" accept=".json" onChange={handleFileChange} className="hidden" />
                </label>
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="border-t border-slate-100 dark:border-slate-800 px-4 py-3 text-[11px] text-slate-400">
          SplitLKR • LKR Expense Splitter
        </div>
      </aside>
    </div>
  );
}
