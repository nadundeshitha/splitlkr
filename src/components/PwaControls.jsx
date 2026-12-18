import React, { useState } from 'react';
import {
  Download,
  WifiOff,
  Smartphone,
  RefreshCw,
  CheckCircle2,
  X,
  Share,
} from 'lucide-react';

/**
 * Header right-side PWA badge/button:
 * - Shows "Offline Mode" when disconnected
 * - Shows clickable "Install App" button when Chrome/Edge/Android supports instant install
 * - Shows "Installed" when opened from Home Screen / Desktop App
 * - Otherwise shows "PWA Ready" (clickable to view quick install instructions)
 */
export function PwaHeaderButton({ pwa }) {
  const [showGuide, setShowGuide] = useState(false);

  const handleInstallClick = async () => {
    if (pwa.canInstall) {
      await pwa.promptInstall();
    } else {
      setShowGuide(true);
    }
  };

  return (
    <>
      <div className="flex items-center gap-1.5">
        {!pwa.isOnline && (
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-1 text-[11px] font-bold text-amber-800 border border-amber-200">
            <WifiOff className="w-3 h-3" />
            Offline
          </span>
        )}

        {pwa.isInstalled ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-700 border border-emerald-200">
            <Smartphone className="w-3 h-3" />
            Installed
          </span>
        ) : pwa.canInstall ? (
          <button
            onClick={handleInstallClick}
            className="inline-flex items-center gap-1.5 rounded-full bg-teal-600 px-3 py-1.5 text-xs font-bold text-white shadow-xs hover:bg-teal-700 active:scale-[0.98] transition cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Install App
          </button>
        ) : (
          <button
            onClick={handleInstallClick}
            className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-600 hover:bg-teal-50 hover:text-teal-700 transition cursor-pointer"
            title="How to install SplitLKR as an app"
          >
            <Smartphone className="w-3 h-3 text-teal-600" />
            PWA Ready
          </button>
        )}
      </div>

      {/* Quick Install Guide Modal (for iOS Safari or when browser prompt isn't active yet) */}
      {showGuide && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 backdrop-blur-xs p-0 sm:p-4">
          <div className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl bg-white shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <div className="flex items-center gap-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-teal-100 text-teal-700">
                  <Smartphone className="w-4 h-4" />
                </div>
                <h2 className="text-base font-extrabold text-slate-900">Install SplitLKR App</h2>
              </div>
              <button
                onClick={() => setShowGuide(false)}
                className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs text-slate-600 leading-relaxed">
              <p>
                SplitLKR is a <strong>Progressive Web App (PWA)</strong>. Install it to launch
                full-screen like a native app and use it <strong>100% offline</strong> on trips!
              </p>

              <div className="space-y-2.5">
                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3">
                  <p className="font-bold text-slate-800 mb-1">Desktop (Chrome / Edge)</p>
                  <p>
                    Click the <strong>Install icon</strong> in the right side of your address bar,
                    or open menu → <strong>Cast, save, and share → Install SplitLKR</strong>.
                  </p>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3">
                  <p className="font-bold text-slate-800 mb-1">Android (Chrome)</p>
                  <p>
                    Tap the <strong>⋮ menu</strong> → <strong>Add to Home screen</strong> →{' '}
                    <strong>Install</strong>.
                  </p>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3">
                  <p className="font-bold text-slate-800 mb-1 flex items-center gap-1">
                    iPhone / iPad (Safari) <Share className="w-3.5 h-3.5 text-teal-600" />
                  </p>
                  <p>
                    Tap the <strong>Share button</strong> at the bottom of Safari → scroll down and
                    tap <strong>Add to Home Screen</strong>.
                  </p>
                </div>
              </div>

              <button
                onClick={() => setShowGuide(false)}
                className="w-full rounded-xl bg-teal-600 py-2.5 text-sm font-bold text-white hover:bg-teal-700 cursor-pointer"
              >
                Got it
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

/**
 * Bottom PWA status banners:
 * - New version available -> Reload button
 * - Offline cache ready -> One-time confirmation banner
 */
export function PwaStatusBanner({ pwa }) {
  if (pwa.needRefresh) {
    return (
      <div className="fixed bottom-4 left-4 right-4 z-50 mx-auto max-w-md rounded-2xl bg-slate-900 p-3.5 text-white shadow-xl flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <RefreshCw className="w-4 h-4 text-teal-400 shrink-0" />
          <p className="text-xs font-semibold">New version of SplitLKR is ready!</p>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            onClick={() => pwa.updateServiceWorker(true)}
            className="rounded-xl bg-teal-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-teal-400 cursor-pointer"
          >
            Update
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

  if (pwa.offlineReady) {
    return (
      <div className="fixed bottom-4 left-4 right-4 z-50 mx-auto max-w-md rounded-2xl bg-emerald-900 p-3.5 text-white shadow-xl flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0" />
          <p className="text-xs font-semibold">
            SplitLKR is cached and ready to work offline!
          </p>
        </div>
        <button
          onClick={pwa.dismissOfflineReady}
          className="rounded-lg p-1 text-emerald-200 hover:text-white cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    );
  }

  return null;
}
