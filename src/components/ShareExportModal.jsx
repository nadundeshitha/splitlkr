import React, { useMemo, useState } from 'react';
import {
  X,
  Copy,
  Check,
  FileSpreadsheet,
  FileJson,
  FileText,
  MessageCircle,
  Loader2,
} from 'lucide-react';
import { buildWhatsAppSummary, buildGroupCSV, triggerFileDownload } from '../lib/exporters.js';
import { downloadGroupStatementPDF } from '../lib/pdfExporter.js';

export default function ShareExportModal({ group, expenses, onClose }) {
  const [copied, setCopied] = useState(false);
  const [generatingPdf, setGeneratingPdf] = useState(false);

  const whatsappText = useMemo(
    () => buildWhatsAppSummary(group, expenses, group.simplifyDebts),
    [group, expenses]
  );

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(whatsappText);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = whatsappText;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2200);
  };

  const handleOpenWhatsApp = () => {
    const url = `https://wa.me/?text=${encodeURIComponent(whatsappText)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const handleDownloadPDF = async () => {
    setGeneratingPdf(true);
    try {
      await downloadGroupStatementPDF(group, expenses);
    } finally {
      setGeneratingPdf(false);
    }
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
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/55 backdrop-blur-xs p-0 sm:p-4">
      <div className="w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl bg-white dark:bg-slate-900 shadow-2xl overflow-hidden max-h-[92vh] flex flex-col border border-slate-200/80 dark:border-slate-800">
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 px-5 py-4">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">Share & Export</h2>
          <button
            onClick={onClose}
            className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto">
          {/* Concise WhatsApp Message Preview */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                WhatsApp Summary
              </p>
              <span className="text-[11px] text-slate-400">
                {group.simplifyDebts ? 'Simplified' : 'Direct'}
              </span>
            </div>
            <pre className="whitespace-pre-wrap rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3.5 font-sans text-xs text-slate-800 dark:text-slate-200 leading-relaxed max-h-56 overflow-y-auto">
              {whatsappText}
            </pre>

            <div className="mt-2.5 grid grid-cols-2 gap-2.5">
              <button
                onClick={handleCopy}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-teal-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-teal-700 cursor-pointer"
              >
                {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                {copied ? 'Copied' : 'Copy Text'}
              </button>
              <button
                onClick={handleOpenWhatsApp}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-emerald-700 cursor-pointer"
              >
                <MessageCircle className="w-4 h-4" />
                WhatsApp
              </button>
            </div>
          </div>

          {/* Printable PDF + CSV + JSON Exports */}
          <div className="border-t border-slate-100 dark:border-slate-800 pt-4 space-y-2.5">
            <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Download Statement
            </p>

            <button
              onClick={handleDownloadPDF}
              disabled={generatingPdf}
              className="w-full flex items-center justify-center gap-2 rounded-xl bg-slate-900 dark:bg-slate-800 border border-slate-800 dark:border-slate-700 py-2.5 text-xs font-bold text-white hover:opacity-90 disabled:opacity-60 cursor-pointer"
            >
              {generatingPdf ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <FileText className="w-4 h-4 text-teal-400" />
              )}
              {generatingPdf ? 'Generating PDF...' : 'Download PDF Statement'}
            </button>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                onClick={handleDownloadCSV}
                className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer"
              >
                <FileSpreadsheet className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                CSV Sheet
              </button>
              <button
                onClick={handleDownloadGroupJSON}
                className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer"
              >
                <FileJson className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                JSON File
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
