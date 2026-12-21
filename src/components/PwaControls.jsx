import React from 'react';
import { Download, WifiOff, RefreshCw, X } from 'lucide-react';

/**
 * Minimalist header PWA indicator:
 * - Only appears when offline or when browser offers instant install (zero noise otherwise!)
 */
export function PwaHeaderButton({ pwa }) {
  return (
    <div className="flex items-center gap-1.5">
      {!pwa.isOnline && (
        <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 dark:bg-amber-500/20 px-2.5 py-1 text-[11px] font-bold text-amber-800 dark:text-amber-300">
          <WifiOff className="w-3 h-3" />
          Offline
        </span>
      )}

      {pwa.canInstall && (
        <button
          onClick={() => pwa.promptInstall()}
          className="inline-flex items-center gap-1 rounded-full bg-teal-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-teal-700 transition cursor-pointer"
          title="Install SplitLKR on your device"
        >
          <Download className="w-3 h-3" />
          <span className="hidden sm:inline">Install</span>
        </button>
      )}
    </div>
  );
}

/**
 * Only shows a compact update toast when a new version needs a manual refresh.
 */
export function PwaStatusBanner({ pwa }) {
  if (!pwa.needRefresh) return null;

  return (
    <div className="fixed bottom-4 left-4 right-4 z-50 mx-auto max-w-md rounded-2xl bg-slate-900 dark:bg-slate-800 p-3.5 text-white shadow-xl flex items-center justify-between gap-3 border border-slate-700">
      <div className="flex items-center gap-2.5 min-w-0">
        <RefreshCw className="w-4 h-4 text-teal-400 shrink-0" />
        <p className="text-xs font-semibold">An update is ready.</p>
      </div>
      <div className="flex items-center gap-1.5 shrink-0">
        <button
          onClick={() => pwa.updateServiceWorker(true)}
          className="rounded-xl bg-teal-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-teal-400 cursor-pointer"
        >
          Refresh
        </button>
        <button
          onClick={pwa.dismissUpdate}
          className="rounded-lg p-1 text-slate-400 hover:text-white cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
