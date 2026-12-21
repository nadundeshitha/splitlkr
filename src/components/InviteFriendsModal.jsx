import React, { useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { X, Copy, Check, MessageCircle, Link2, Users } from 'lucide-react';

export default function InviteFriendsModal({ group, onClose }) {
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const code = group.inviteCode || '------';
  const publicOrigin = Capacitor.isNativePlatform()
    ? 'https://splitlkr.vercel.app'
    : window.location.origin;
  const inviteUrl = `${publicOrigin}/?join=${encodeURIComponent(code)}`;

  const copyText = async (text, setter) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setter(true);
    setTimeout(() => setter(false), 2000);
  };

  const handleWhatsAppInvite = () => {
    const msg = `Join our "${group.name}" group on SplitLKR to track and split expenses together:\n\n${inviteUrl}\nInvite Code: *${code}*`;
    window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank', 'noopener,noreferrer');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/55 backdrop-blur-xs p-0 sm:p-4">
      <div className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl bg-white dark:bg-slate-900 shadow-2xl overflow-hidden border border-slate-200/80 dark:border-slate-800">
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 px-5 py-4">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-teal-50 dark:bg-teal-500/15 text-teal-700 dark:text-teal-400">
              <Users className="w-4 h-4" />
            </div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">Invite Members</h2>
          </div>
          <button
            onClick={onClose}
            className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
            Share this code or link with your group. Once they join, everyone sees updates live.
          </p>

          <div className="rounded-2xl border border-dashed border-teal-300 dark:border-teal-500/40 bg-teal-50/50 dark:bg-teal-500/10 p-4 text-center">
            <p className="text-[11px] font-bold uppercase tracking-wider text-teal-700 dark:text-teal-400">
              Invite Code
            </p>
            <p className="mt-1 text-3xl font-extrabold tracking-[0.25em] text-teal-950 dark:text-white select-all">
              {code}
            </p>
            <button
              onClick={() => copyText(code, setCopiedCode)}
              className="mt-2.5 inline-flex items-center gap-1.5 rounded-xl bg-white dark:bg-slate-800 border border-teal-200 dark:border-slate-700 px-3 py-1.5 text-xs font-bold text-teal-800 dark:text-teal-300 hover:bg-teal-100 dark:hover:bg-slate-700 cursor-pointer"
            >
              {copiedCode ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedCode ? 'Copied' : 'Copy Code'}
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              onClick={() => copyText(inviteUrl, setCopiedLink)}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 py-2.5 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer"
            >
              {copiedLink ? <Check className="w-4 h-4 text-emerald-600" /> : <Link2 className="w-4 h-4" />}
              {copiedLink ? 'Link Copied' : 'Copy Link'}
            </button>
            <button
              onClick={handleWhatsAppInvite}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 py-2.5 text-xs font-bold text-white hover:bg-emerald-700 cursor-pointer"
            >
              <MessageCircle className="w-4 h-4" />
              WhatsApp
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
