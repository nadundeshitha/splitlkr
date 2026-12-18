import React, { useState } from 'react';
import { X, Copy, Check, MessageCircle, Link2, Users } from 'lucide-react';

export default function InviteFriendsModal({ group, onClose }) {
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const code = group.inviteCode || '------';
  const inviteUrl = `${window.location.origin}/?join=${encodeURIComponent(code)}`;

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
    const msg = `Hey! Join our "${group.name}" expense group on SplitLKR so we can track & split bills live:\n\n🔗 ${inviteUrl}\n🔑 Invite Code: *${code}*`;
    window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank', 'noopener,noreferrer');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 backdrop-blur-xs p-0 sm:p-4">
      <div className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl bg-white shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-teal-100 text-teal-700">
              <Users className="w-4 h-4" />
            </div>
            <h2 className="text-base font-extrabold text-slate-900">Invite Friends to Sync Live</h2>
          </div>
          <button
            onClick={onClose}
            className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <p className="text-xs text-slate-600 leading-relaxed">
            Share this code or link with your roommates or trip buddies. Once they sign in and join,
            everyone sees new expenses and settlements <strong>live in real time</strong>!
          </p>

          {/* Big Code Box */}
          <div className="rounded-2xl border-2 border-dashed border-teal-300 bg-teal-50/60 p-4 text-center">
            <p className="text-[11px] font-bold uppercase tracking-wider text-teal-700">
              6-Character Invite Code
            </p>
            <p className="mt-1 text-3xl font-extrabold tracking-[0.25em] text-teal-950 select-all">
              {code}
            </p>
            <button
              onClick={() => copyText(code, setCopiedCode)}
              className="mt-2.5 inline-flex items-center gap-1.5 rounded-xl bg-white border border-teal-200 px-3 py-1.5 text-xs font-bold text-teal-800 hover:bg-teal-100 cursor-pointer"
            >
              {copiedCode ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedCode ? 'Code Copied!' : 'Copy Code'}
            </button>
          </div>

          {/* Direct Link + WhatsApp */}
          <div className="grid grid-cols-2 gap-2.5">
            <button
              onClick={() => copyText(inviteUrl, setCopiedLink)}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-100 cursor-pointer"
            >
              {copiedLink ? <Check className="w-4 h-4 text-emerald-600" /> : <Link2 className="w-4 h-4" />}
              {copiedLink ? 'Link Copied!' : 'Copy Invite Link'}
            </button>
            <button
              onClick={handleWhatsAppInvite}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 py-2.5 text-xs font-bold text-white hover:bg-emerald-700 cursor-pointer"
            >
              <MessageCircle className="w-4 h-4" />
              Share on WhatsApp
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
