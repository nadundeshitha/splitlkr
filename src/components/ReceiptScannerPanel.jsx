import React, { useEffect, useState } from 'react';
import {
  Sparkles,
  Camera,
  Loader2,
  CheckCircle2,
  AlertTriangle,
  KeyRound,
  ChevronDown,
  ChevronUp,
  Image as ImageIcon,
} from 'lucide-react';
import {
  prepareReceiptForScan,
  scanReceiptWithGemini,
  checkScannerServerStatus,
  getSavedGeminiKey,
  saveGeminiKey,
  SAMPLE_RECEIPT_SCANS,
} from '../lib/receiptScanner.js';
import { formatLKR } from '../lib/currency.js';

export default function ReceiptScannerPanel({
  defaultOpen = false,
  onScanComplete,
  lastScanMeta,
}) {
  const [expanded, setExpanded] = useState(defaultOpen);
  const [scanning, setScanning] = useState(false);
  const [previewUrl, setPreviewUrl] = useState('');
  const [error, setError] = useState('');
  const [serverStatus, setServerStatus] = useState({ checked: false, configured: false });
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

  const hasReadyKey = serverStatus.configured || Boolean(personalKey.trim());

  const handleFileSelected = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setError('');
    setScanning(true);

    try {
      const { scanDataUrl, thumbDataUrl } = await prepareReceiptForScan(file);
      setPreviewUrl(thumbDataUrl);

      const rawResult = await scanReceiptWithGemini(scanDataUrl, {
        personalApiKey: personalKey,
      });

      if (!rawResult?.items?.length) {
        setError(
          rawResult?.notes ||
            'Gemini could not find bill items in that photo. Try a clearer, closer shot of the receipt.'
        );
        return;
      }

      onScanComplete(rawResult, thumbDataUrl);
    } catch (err) {
      if (err.code === 'MISSING_API_KEY') {
        setShowKeyBox(true);
      }
      setError(err.message || 'Could not scan receipt. Please try again.');
    } finally {
      setScanning(false);
    }
  };

  const handleTrySample = (sample) => {
    setError('');
    onScanComplete(sample.raw, '');
  };

  const handleSaveKey = () => {
    saveGeminiKey(personalKey);
    setKeySavedToast(true);
    setError('');
    setTimeout(() => setKeySavedToast(false), 1800);
  };

  return (
    <div className="rounded-2xl border border-indigo-200/90 bg-gradient-to-br from-indigo-50/80 via-teal-50/60 to-emerald-50/60 overflow-hidden">
      {/* Header Toggle */}
      <button
        type="button"
        onClick={() => setExpanded((p) => !p)}
        className="w-full flex items-center justify-between gap-2 px-4 py-3 text-left cursor-pointer"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-teal-600 text-white shadow-xs">
            <Sparkles className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-xs sm:text-sm font-extrabold text-slate-900">
                Scan Bill with Gemini AI
              </span>
              {serverStatus.checked && (
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                    hasReadyKey
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-amber-100 text-amber-800'
                  }`}
                >
                  {serverStatus.configured
                    ? 'Gemini 2.5 Ready'
                    : personalKey.trim()
                    ? 'Personal Key Active'
                    : 'Key Needed'}
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-600 truncate">
              Snap a restaurant or Keells receipt → auto-fills items, 10% SC & taxes
            </p>
          </div>
        </div>
        {expanded ? (
          <ChevronUp className="w-4 h-4 text-slate-500 shrink-0" />
        ) : (
          <ChevronDown className="w-4 h-4 text-slate-500 shrink-0" />
        )}
      </button>

      {expanded && (
        <div className="px-4 pb-4 space-y-3 border-t border-indigo-100/80 pt-3">
          {/* Upload / Camera Controls */}
          {scanning ? (
            <div className="rounded-2xl bg-white border border-indigo-200 p-4 flex items-center gap-3.5">
              {previewUrl ? (
                <img
                  src={previewUrl}
                  alt="Scanning bill"
                  className="h-16 w-16 rounded-xl object-cover border border-slate-200 shrink-0 opacity-85"
                />
              ) : (
                <div className="h-16 w-16 rounded-xl bg-indigo-50 flex items-center justify-center shrink-0">
                  <ImageIcon className="w-6 h-6 text-indigo-400" />
                </div>
              )}
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 text-indigo-700 font-bold text-xs sm:text-sm">
                  <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                  Gemini AI is reading your receipt...
                </div>
                <p className="mt-1 text-[11px] text-slate-500">
                  Extracting dishes, quantities, service charge & taxes into Itemized Split.
                </p>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              <label className="flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-teal-600 px-3 py-2.5 text-xs font-bold text-white shadow-sm hover:opacity-95 active:scale-[0.99] transition cursor-pointer">
                <Camera className="w-4 h-4" />
                Take Bill Photo
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={handleFileSelected}
                  className="hidden"
                />
              </label>
              <label className="flex items-center justify-center gap-2 rounded-xl border border-indigo-200 bg-white px-3 py-2.5 text-xs font-bold text-indigo-800 hover:bg-indigo-50 active:scale-[0.99] transition cursor-pointer">
                <ImageIcon className="w-4 h-4" />
                Upload Gallery
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleFileSelected}
                  className="hidden"
                />
              </label>
            </div>
          )}

          {/* Scan Result Verification Badge */}
          {lastScanMeta && !scanning && (
            <div
              className={`rounded-xl border px-3 py-2.5 text-xs flex items-start gap-2 ${
                lastScanMeta.isExactMatch
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                  : 'border-amber-200 bg-amber-50 text-amber-900'
              }`}
            >
              {lastScanMeta.isExactMatch ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              )}
              <div className="min-w-0">
                <p className="font-bold">
                  {lastScanMeta.isExactMatch
                    ? `Matched printed bill total (${formatLKR(lastScanMeta.printedTotal)})!`
                    : `Extracted ${lastScanMeta.itemCount} items — printed total was ${formatLKR(
                        lastScanMeta.printedTotal
                      )} (diff ${formatLKR(lastScanMeta.totalDiff, { showSign: true })})`}
                </p>
                <p className="text-[11px] opacity-85 mt-0.5">
                  Tap member names on each item below to pick who shared what, then save.
                </p>
              </div>
            </div>
          )}

          {/* Error Display */}
          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
              {error}
            </div>
          )}

          {/* Footer: Quick Demo Receipts + Optional API Key Toggle */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[10px] font-bold uppercase tracking-wide text-slate-400">
                Test scan:
              </span>
              {SAMPLE_RECEIPT_SCANS.map((sample) => (
                <button
                  key={sample.label}
                  type="button"
                  onClick={() => handleTrySample(sample)}
                  className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-600 hover:border-teal-300 hover:text-teal-700 cursor-pointer"
                >
                  {sample.label}
                </button>
              ))}
            </div>

            {!serverStatus.configured && (
              <button
                type="button"
                onClick={() => setShowKeyBox((p) => !p)}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-indigo-700 hover:underline cursor-pointer"
              >
                <KeyRound className="w-3 h-3" />
                {personalKey.trim() ? 'Edit API Key' : 'Add Gemini Key'}
              </button>
            )}
          </div>

          {/* Optional BYOK Gemini Key Drawer (shown when server key isn't configured yet) */}
          {showKeyBox && !serverStatus.configured && (
            <div className="rounded-xl border border-slate-200 bg-white p-3 space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-[11px] font-bold text-slate-700">
                  Personal Gemini API Key (stored only in this browser)
                </label>
                <a
                  href="https://aistudio.google.com/apikey"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[11px] font-bold text-teal-700 hover:underline"
                >
                  Get free key →
                </a>
              </div>
              <div className="flex gap-2">
                <input
                  type="password"
                  value={personalKey}
                  onChange={(e) => setPersonalKey(e.target.value)}
                  placeholder="AIzaSy..."
                  className="flex-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-mono text-slate-800 focus:border-indigo-500 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleSaveKey}
                  className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-indigo-700 cursor-pointer"
                >
                  {keySavedToast ? 'Saved!' : 'Save'}
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
