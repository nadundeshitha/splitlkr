import React, { useState } from 'react';
import { X, Handshake, ArrowRight, Landmark, Copy, Check } from 'lucide-react';
import { PAYMENT_METHODS, PaymentMethodIcon } from '../data/constants.jsx';
import { formatLKR } from '../lib/currency.js';

export default function SettleUpModal({ group, initialTransfer, onClose, onSave }) {
  const defaultFrom = initialTransfer?.fromId || group.members[1]?.id || group.members[0]?.id || '';
  const defaultTo = initialTransfer?.toId || group.members[0]?.id || '';

  const [fromId, setFromId] = useState(defaultFrom);
  const [toId, setToId] = useState(defaultTo);
  const [amount, setAmount] = useState(
    initialTransfer?.amount ? String(initialTransfer.amount) : ''
  );
  const [paymentMethod, setPaymentMethod] = useState('bank');
  const [notes, setNotes] = useState('');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [error, setError] = useState('');
  const [copiedBank, setCopiedBank] = useState(false);

  const recipientMember = group.members.find((m) => m.id === toId);
  const recipientPaymentInfo = recipientMember?.paymentInfo?.trim() || '';

  const handleCopyBank = async () => {
    if (!recipientPaymentInfo) return;
    try {
      await navigator.clipboard.writeText(recipientPaymentInfo);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = recipientPaymentInfo;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopiedBank(true);
    setTimeout(() => setCopiedBank(false), 1800);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const num = Number(amount);
    if (!fromId || !toId || fromId === toId) {
      setError('Choose two different members.');
      return;
    }
    if (!Number.isFinite(num) || num <= 0) {
      setError('Enter an amount greater than Rs. 0.');
      return;
    }

    onSave({
      fromId,
      toId,
      amount: Math.round(num * 100) / 100,
      paymentMethod,
      notes: notes.trim(),
      date: new Date(date + 'T12:00:00').toISOString(),
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/55 backdrop-blur-xs p-0 sm:p-4">
      <div className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl bg-white dark:bg-slate-900 shadow-2xl overflow-hidden max-h-[92vh] flex flex-col border border-slate-200/80 dark:border-slate-800">
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 px-5 py-4">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-100 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-400">
              <Handshake className="w-4 h-4" />
            </div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">Record Payment</h2>
          </div>
          <button
            onClick={onClose}
            className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 overflow-y-auto">
          {group.members.length < 2 ? (
            <div className="rounded-2xl bg-slate-50 dark:bg-slate-800 p-4 text-center text-xs text-slate-600 dark:text-slate-300">
              Add or invite at least one more member to record a settlement.
            </div>
          ) : (
            <>
              <div className="grid grid-cols-[1fr_auto_1fr] items-end gap-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    From
                  </label>
                  <select
                    value={fromId}
                    onChange={(e) => {
                      setFromId(e.target.value);
                      setError('');
                    }}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2.5 text-sm font-semibold text-slate-800 dark:text-white focus:border-teal-500 focus:outline-none"
                  >
                    {group.members.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="pb-2.5 text-slate-400">
                  <ArrowRight className="w-4 h-4" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    To
                  </label>
                  <select
                    value={toId}
                    onChange={(e) => {
                      setToId(e.target.value);
                      setError('');
                    }}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2.5 text-sm font-semibold text-slate-800 dark:text-white focus:border-teal-500 focus:outline-none"
                  >
                    {group.members.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {recipientPaymentInfo && (
                <div className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs">
                  <div className="flex items-center gap-2 min-w-0 text-slate-700 dark:text-slate-200">
                    <Landmark className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400 shrink-0" />
                    <span className="truncate font-medium">{recipientPaymentInfo}</span>
                  </div>
                  <button
                    type="button"
                    onClick={handleCopyBank}
                    className="inline-flex items-center gap-1 shrink-0 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-2 py-1 text-[11px] font-bold text-slate-700 dark:text-slate-200 hover:border-teal-400 cursor-pointer"
                  >
                    {copiedBank ? (
                      <>
                        <Check className="w-3 h-3 text-emerald-600" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" />
                        Copy
                      </>
                    )}
                  </button>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  Amount (LKR)
                </label>
                <div className="relative">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-bold text-slate-400">
                    Rs.
                  </span>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={amount}
                    onChange={(e) => {
                      setAmount(e.target.value);
                      setError('');
                    }}
                    placeholder="0.00"
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 pl-11 pr-4 py-3 text-lg font-extrabold text-slate-900 dark:text-white tabular-nums focus:border-emerald-500 focus:outline-none"
                    required
                  />
                </div>
                {initialTransfer?.amount && (
                  <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                    Full balance: {formatLKR(initialTransfer.amount)} (edit for partial payment)
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5">
                  Method
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {PAYMENT_METHODS.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setPaymentMethod(m.id)}
                      className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition cursor-pointer ${
                        paymentMethod === m.id
                          ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-300'
                          : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700'
                      }`}
                    >
                      <PaymentMethodIcon method={m.id} className="w-3.5 h-3.5" />
                      <span>{m.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    Date
                  </label>
                  <input
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-medium text-slate-800 dark:text-white focus:border-teal-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    Note (optional)
                  </label>
                  <input
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="e.g., Bank transfer"
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-800 dark:text-white focus:border-teal-500 focus:outline-none"
                  />
                </div>
              </div>

              {error && (
                <div className="rounded-xl bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/30 px-3 py-2 text-xs font-semibold text-rose-700 dark:text-rose-300">
                  {error}
                </div>
              )}

              <div className="flex gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 py-2.5 text-sm font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 rounded-xl bg-emerald-600 py-2.5 text-sm font-bold text-white hover:bg-emerald-700 cursor-pointer"
                >
                  Save Payment
                </button>
              </div>
            </>
          )}
        </form>
      </div>
    </div>
  );
}
