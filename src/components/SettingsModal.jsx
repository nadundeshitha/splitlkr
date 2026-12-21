import React from 'react';
import {
  X,
  Moon,
  Sun,
  Download,
  Upload,
  Cloud,
  Smartphone,
  SlidersHorizontal,
} from 'lucide-react';

export default function SettingsModal({
  dark,
  onToggleDark,
  isCloudMode,
  userEmail,
  pwa,
  onOpenAuth,
  onExportBackup,
  onImportBackup,
  onClose,
}) {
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
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/55 backdrop-blur-xs p-0 sm:p-4">
      <div className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl bg-white dark:bg-slate-900 shadow-2xl overflow-hidden border border-slate-200/80 dark:border-slate-800">
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
              <SlidersHorizontal className="w-4 h-4" />
            </div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">Settings</h2>
          </div>
          <button
            onClick={onClose}
            className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-3">
          {/* Appearance */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 p-3.5 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                {dark ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
              </div>
              <div>
                <p className="text-sm font-bold text-slate-900 dark:text-white">Dark Mode</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {dark ? 'Dark appearance active' : 'Light appearance active'}
                </p>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={dark}
              onClick={onToggleDark}
              className={`relative inline-flex h-6 w-11 items-center rounded-full transition cursor-pointer ${
                dark ? 'bg-teal-600' : 'bg-slate-300'
              }`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition ${
                  dark ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          {/* Account & Sync */}
          <button
            onClick={() => {
              onClose();
              onOpenAuth();
            }}
            className="w-full rounded-2xl border border-slate-200 dark:border-slate-800 p-3.5 flex items-center justify-between text-left hover:bg-slate-50 dark:hover:bg-slate-800/60 transition cursor-pointer"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-teal-50 dark:bg-teal-500/15 text-teal-700 dark:text-teal-400">
                <Cloud className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-bold text-slate-900 dark:text-white">
                  {isCloudMode ? 'Account & Cloud Sync' : 'Sign In to Sync'}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                  {isCloudMode ? userEmail : 'Sync trips and bills live with friends'}
                </p>
              </div>
            </div>
            <span className="text-xs font-semibold text-teal-600 dark:text-teal-400 shrink-0">
              Manage
            </span>
          </button>

          {/* Install App option if available */}
          {pwa.canInstall && (
            <button
              onClick={async () => {
                await pwa.promptInstall();
                onClose();
              }}
              className="w-full rounded-2xl border border-slate-200 dark:border-slate-800 p-3.5 flex items-center justify-between text-left hover:bg-slate-50 dark:hover:bg-slate-800/60 transition cursor-pointer"
            >
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                  <Smartphone className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-sm font-bold text-slate-900 dark:text-white">Install App</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Add SplitLKR to your home screen
                  </p>
                </div>
              </div>
              <span className="text-xs font-semibold text-teal-600 dark:text-teal-400">
                Install
              </span>
            </button>
          )}

          {/* Data Backup & Restore */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 p-3.5 space-y-2.5">
            <div>
              <p className="text-sm font-bold text-slate-900 dark:text-white">Data Backup</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Save or restore a copy of your groups as JSON
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={onExportBackup}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Export JSON
              </button>
              <label className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                Import JSON
                <input type="file" accept=".json" onChange={handleFileChange} className="hidden" />
              </label>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
