import React, { useEffect, useState } from 'react';
import {
  Camera,
  Upload,
  Loader2,
  CheckCircle2,
  AlertTriangle,
  KeyRound,
  ChevronDown,
  ChevronUp,
  ScanLine,
  Image as ImageIcon,
  Lock,
} from 'lucide-react';
import {
  prepareReceiptForScan,
  scanReceiptWithGemini,
  checkScannerServerStatus,
  getSavedGeminiKey,
  saveGeminiKey,
} from '../lib/receiptScanner.js';
import { formatLKR } from '../lib/currency.js';

export default function ReceiptScannerPanel({
  defaultOpen = false,
  isSignedIn = false,
  onOpenAuth,
  onScanComplete,
  lastScanMeta,
}) {
  const [expanded, setExpanded] = useState(defaultOpen);
  const [scanning, setScanning] = useState(false);
  const [previewUrl, setPreviewUrl] = useState('');
  const [error, setError] = useState('');
  const [quotaInfo, setQuotaInfo] = useState(null);
  const [serverStatus, setServerStatus] = useState({
    checked: false,
    configured: false,
    requiresAuth: false,
    dailyLimit: 15,
  });
  const [showKeyBox, setShowKeyBox] = useState(false);
  const [personalKey, setPersonalKey] = useState(() => getSavedGeminiKey());
  const [keySavedToast, setKeySavedToast] = useState(false);

  useEffect(() => {
    let mounted = true;
    checkScannerServerStatus().then((status) => {
      if (mounted) {
        setServerStatus({ checked: true, ...status });
      }
    });
    return () => {
      mounted = false;
    };
  }, []);

  const needsSignIn =
    serverStatus.checked &&
    serverStatus.requiresAuth &&
    !isSignedIn &&
    !personalKey.trim();

  const handleFileSelected = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setError('');
    setScanning(true);

    try {
      const { scanDataUrl, thumbDataUrl } = await prepareReceiptForScan(file);
      setPreviewUrl(thumbDataUrl);

      const { result: rawResult, quota } = await scanReceiptWithGemini(scanDataUrl, {
        personalApiKey: personalKey,
      });

      if (quota) setQuotaInfo(quota);

      if (!rawResult?.items?.length) {
        setError(
          rawResult?.notes ||
            'Could not find bill items in that photo. Try a clearer, well-lit photo of the receipt.'
        );
        return;
      }

      onScanComplete(rawResult, thumbDataUrl);
    } catch (err) {
      if (err.code === 'MISSING_API_KEY') {
        setShowKeyBox(true);
      }
      if (err.quota) setQuotaInfo(err.quota);
      setError(err.message || 'Could not scan receipt. Please try again.');
    } finally {
      setScanning(false);
    }
  };

  const handleSaveKey = () => {
    saveGeminiKey(personalKey);
    setKeySavedToast(true);
    setError('');
    setTimeout(() => setKeySavedToast(false), 1800);
  };

  return (
    <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-800/60 overflow-hidden">
      {/* Header Toggle */}
      <button
        type="button"
        onClick={() => setExpanded((p) => !p)}
        className="w-full flex items-center justify-between gap-2 px-4 py-3 text-left cursor-pointer"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-teal-600 text-white">
            <ScanLine className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <span className="block text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
              Scan a receipt
            </span>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              Auto-fill items, service charge, and total from a bill photo
            </p>
          </div>
        </div>
        {expanded ? (
          <ChevronUp className="w-4 h-4 text-slate-400 shrink-0" />
        ) : (
          <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
        )}
      </button>

      {expanded && (
        <div className="px-4 pb-4 space-y-3 border-t border-slate-200/70 dark:border-slate-700/70 pt-3">
          {needsSignIn ? (
            <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <Lock className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs font-bold text-slate-900 dark:text-white">
                    Sign in to scan receipts
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    Includes up to {serverStatus.dailyLimit} free scans per day per account.
                  </p>
                </div>
              </div>
              {onOpenAuth && (
                <button
                  type="button"
                  onClick={onOpenAuth}
                  className="shrink-0 rounded-xl bg-teal-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-teal-700 cursor-pointer"
                >
                  Sign In
                </button>
              )}
            </div>
          ) : scanning ? (
            <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-3.5 flex items-center gap-3">
              {previewUrl ? (
                <img
                  src={previewUrl}
                  alt="Scanning receipt"
                  className="h-14 w-14 rounded-lg object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                />
              ) : (
                <div className="h-14 w-14 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0">
                  <ImageIcon className="w-5 h-5 text-slate-400" />
                </div>
              )}
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 text-teal-700 dark:text-teal-400 font-bold text-xs sm:text-sm">
                  <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                  Reading receipt...
                </div>
                <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                  Extracting items, service charge, and taxes
                </p>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              <label className="flex items-center justify-center gap-2 rounded-xl bg-teal-600 px-3 py-2.5 text-xs font-bold text-white hover:bg-teal-700 active:scale-[0.99] transition cursor-pointer">
                <Camera className="w-4 h-4" />
                Take Photo
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={handleFileSelected}
                  className="hidden"
                />
              </label>
              <label className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2.5 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 active:scale-[0.99] transition cursor-pointer">
                <Upload className="w-4 h-4" />
                Upload Photo
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleFileSelected}
                  className="hidden"
                />
              </label>
            </div>
          )}

          {/* Scan Result Verification Badge + Remaining Daily Quota */}
          {lastScanMeta && !scanning && (
            <div
              className={`rounded-xl border px-3 py-2.5 text-xs flex items-start gap-2 ${
                lastScanMeta.isExactMatch
                  ? 'border-emerald-200 dark:border-emerald-500/30 bg-emerald-50 dark:bg-emerald-500/10 text-emerald-900 dark:text-emerald-200'
                  : 'border-amber-200 dark:border-amber-500/30 bg-amber-50 dark:bg-amber-500/10 text-amber-900 dark:text-amber-200'
              }`}
            >
              {lastScanMeta.isExactMatch ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
              )}
              <div className="min-w-0 flex-1">
                <p className="font-bold">
                  {lastScanMeta.isExactMatch
                    ? `Matched bill total (${formatLKR(lastScanMeta.printedTotal)})`
                    : `Found ${lastScanMeta.itemCount} items — bill total was ${formatLKR(
                        lastScanMeta.printedTotal
                      )} (diff ${formatLKR(lastScanMeta.totalDiff, { showSign: true })})`}
                </p>
                <p className="text-[11px] opacity-85 mt-0.5">
                  Tap names on each item below to choose who shared it.
                  {quotaInfo && ` • ${quotaInfo.remaining}/${quotaInfo.limit} scans left today`}
                </p>
              </div>
            </div>
          )}

          {error && (
            <div className="rounded-xl border border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/10 px-3 py-2 text-xs font-semibold text-rose-700 dark:text-rose-300">
              {error}
            </div>
          )}

          {/* Only show key setup if server key isn't configured */}
          {serverStatus.checked && !serverStatus.configured && (
            <div className="pt-1">
              <button
                type="button"
                onClick={() => setShowKeyBox((p) => !p)}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400 hover:text-teal-600 cursor-pointer"
              >
                <KeyRound className="w-3 h-3" />
                {personalKey.trim() ? 'Update API Key' : 'Configure Scanner Key'}
              </button>

              {showKeyBox && (
                <div className="mt-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-3 space-y-2">
                  <div className="flex gap-2">
                    <input
                      type="password"
                      value={personalKey}
                      onChange={(e) => setPersonalKey(e.target.value)}
                      placeholder="Paste API key..."
                      className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-2.5 py-1.5 text-xs font-mono text-slate-800 dark:text-slate-200 focus:border-teal-500 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={handleSaveKey}
                      className="rounded-lg bg-teal-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-teal-700 cursor-pointer"
                    >
                      {keySavedToast ? 'Saved' : 'Save'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
