import React, { useMemo, useState } from 'react';
import { X, Copy, Check, FileSpreadsheet, FileJson, MessageCircle } from 'lucide-react';
import { buildWhatsAppSummary, buildGroupCSV, triggerFileDownload } from '../lib/exporters.js';

export default function ShareExportModal({ group, expenses, onClose }) {
  const [copied, setCopied] = useState(false);

  const whatsappText = useMemo(
    () => buildWhatsAppSummary(group, expenses, group.simplifyDebts),
    [group, expenses]
  );

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(whatsappText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      // Fallback for older browsers
      const ta = document.createElement('textarea');
      ta.value = whatsappText;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    }
  };

  const handleOpenWhatsApp = () => {
    const url = `https://wa.me/?text=${encodeURIComponent(whatsappText)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const handleDownloadCSV = () => {
    const csv = buildGroupCSV(group, expenses);
    const slug = group.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    triggerFileDownload(`splitlkr-${slug}.csv`, csv, 'text/csv;charset=utf-8');
  };

  const handleDownloadGroupJSON = () => {
    const payload = JSON.stringify(
      { version: 1, groups: [group], expenses, activities: [] },
      null,
      2
    );
    const slug = group.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    triggerFileDownload(`splitlkr-${slug}.json`, payload, 'application/json');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 backdrop-blur-xs p-0 sm:p-4">
      <div className="w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl bg-white shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <h2 className="text-base font-extrabold text-slate-900">Share & Export Group</h2>
          <button
            onClick={onClose}
            className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto">
          {/* WhatsApp Message Preview */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <p className="text-xs font-bold text-slate-700">WhatsApp Settlement Summary</p>
              <span className="text-[11px] text-slate-400">
                {group.simplifyDebts ? 'Simplified debts' : 'Direct debts'}
              </span>
            </div>
            <pre className="whitespace-pre-wrap rounded-2xl border border-emerald-200 bg-emerald-50/50 p-3.5 font-sans text-xs text-slate-800 leading-relaxed max-h-60 overflow-y-auto">
              {whatsappText}
            </pre>

            <div className="mt-2.5 grid grid-cols-2 gap-2.5">
              <button
                onClick={handleCopy}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-teal-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-teal-700 cursor-pointer"
              >
                {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                {copied ? 'Copied!' : 'Copy Message'}
              </button>
              <button
                onClick={handleOpenWhatsApp}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-emerald-700 cursor-pointer"
              >
                <MessageCircle className="w-4 h-4" />
                Open WhatsApp
              </button>
            </div>
          </div>

          {/* File Exports */}
          <div className="border-t border-slate-100 pt-4">
            <p className="text-xs font-bold text-slate-700 mb-2">Export Files</p>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                onClick={handleDownloadCSV}
                className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
                Download CSV
              </button>
              <button
                onClick={handleDownloadGroupJSON}
                className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <FileJson className="w-4 h-4 text-indigo-600" />
                Group JSON
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
