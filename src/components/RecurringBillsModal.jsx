import React, { useEffect, useState } from 'react';
import { X, Repeat, Plus, Trash2, CheckCircle2, CalendarClock } from 'lucide-react';
import { RECURRING_TEMPLATES, EXPENSE_CATEGORIES, CategoryIcon } from '../data/constants.jsx';
import { formatLKR } from '../lib/currency.js';
import { calculateExpenseSplits } from '../lib/splitEngine.js';
import { generateId } from '../data/storage.js';

const STORAGE_PREFIX = 'splitlkr_recurring_v1_';

function loadRecurring(groupId) {
  try {
    const raw = localStorage.getItem(STORAGE_PREFIX + groupId);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveRecurring(groupId, list) {
  try {
    localStorage.setItem(STORAGE_PREFIX + groupId, JSON.stringify(list));
  } catch {
    // ignore
  }
}

export function getDueRecurringCount(groupId) {
  const list = loadRecurring(groupId);
  const currentMonth = new Date().toISOString().slice(0, 7); // YYYY-MM
  return list.filter((b) => b.lastLoggedMonth !== currentMonth).length;
}

export default function RecurringBillsModal({ group, onClose, onAddExpenseFromRecurring }) {
  const defaultPayerId = (group.members.find((m) => m.isMe) || group.members[0])?.id || '';
  const currentMonth = new Date().toISOString().slice(0, 7);

  const [bills, setBills] = useState(() => loadRecurring(group.id));
  const [name, setName] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState('utilities');
  const [dayOfMonth, setDayOfMonth] = useState('1');
  const [payerId, setPayerId] = useState(defaultPayerId);

  useEffect(() => {
    saveRecurring(group.id, bills);
  }, [group.id, bills]);

  const handleAddTemplate = (e) => {
    e.preventDefault();
    const num = Number(amount);
    if (!name.trim() || !Number.isFinite(num) || num <= 0) return;

    const next = {
      id: generateId('rec'),
      name: name.trim(),
      amount: Math.round(num * 100) / 100,
      category,
      dayOfMonth: Math.max(1, Math.min(28, Number(dayOfMonth) || 1)),
      payerId: payerId || defaultPayerId,
      lastLoggedMonth: '',
    };
    setBills((prev) => [next, ...prev]);
    setName('');
    setAmount('');
  };

  const handleApplyPreset = (preset) => {
    setName(preset.label);
    setCategory(preset.category);
    setDayOfMonth(String(preset.dayOfMonth));
  };

  const handleLogThisMonth = (bill) => {
    const allIds = group.members.map((m) => m.id);
    const { splits } = calculateExpenseSplits({
      totalAmount: bill.amount,
      splitType: 'equal',
      participantIds: allIds,
    });

    const monthLabel = new Date().toLocaleDateString('en-LK', {
      month: 'long',
      year: 'numeric',
    });

    const expenseObj = {
      id: generateId('exp'),
      groupId: group.id,
      description: `${bill.name} (${monthLabel})`,
      amount: bill.amount,
      category: bill.category,
      splitType: 'equal',
      paidBy: { [bill.payerId]: bill.amount },
      splits,
      date: new Date().toISOString(),
      notes: `Monthly recurring bill (due day ${bill.dayOfMonth})`,
      isSettlement: false,
    };

    onAddExpenseFromRecurring(expenseObj);
    setBills((prev) =>
      prev.map((b) => (b.id === bill.id ? { ...b, lastLoggedMonth: currentMonth } : b))
    );
  };

  const handleDelete = (id) => {
    setBills((prev) => prev.filter((b) => b.id !== id));
  };

  const memberMap = Object.fromEntries(group.members.map((m) => [m.id, m.name]));

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/55 backdrop-blur-xs p-0 sm:p-4">
      <div className="w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl bg-white dark:bg-slate-900 shadow-2xl overflow-hidden max-h-[90vh] flex flex-col border border-slate-200/80 dark:border-slate-800">
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-teal-50 dark:bg-teal-500/15 text-teal-700 dark:text-teal-400">
              <Repeat className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">Monthly Bills</h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Save regular bills and log them in one tap each month
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-5 overflow-y-auto">
          {/* Saved Monthly Bills */}
          {bills.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-bold text-slate-600 dark:text-slate-400">
                Scheduled Bills ({bills.length})
              </p>
              {bills.map((bill) => {
                const loggedThisMonth = bill.lastLoggedMonth === currentMonth;
                return (
                  <div
                    key={bill.id}
                    className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/50 p-3 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300">
                        <CategoryIcon category={bill.category} className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                          {bill.name}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                          {formatLKR(bill.amount, { compactDecimals: true })} • Day {bill.dayOfMonth} • Paid by{' '}
                          {memberMap[bill.payerId] || 'Member'}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {loggedThisMonth ? (
                        <span className="inline-flex items-center gap-1 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 px-2.5 py-1.5 text-[11px] font-bold text-emerald-700 dark:text-emerald-400">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Logged
                        </span>
                      ) : (
                        <button
                          onClick={() => handleLogThisMonth(bill)}
                          className="inline-flex items-center gap-1 rounded-xl bg-teal-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-teal-700 cursor-pointer"
                        >
                          <CalendarClock className="w-3.5 h-3.5" />
                          Log Now
                        </button>
                      )}
                      <button
                        onClick={() => handleDelete(bill.id)}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 dark:hover:bg-rose-500/15 hover:text-rose-600 cursor-pointer"
                        title="Remove recurring bill"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Add New Monthly Bill Form */}
          <form onSubmit={handleAddTemplate} className="space-y-3 rounded-2xl border border-slate-200 dark:border-slate-800 p-4">
            <p className="text-xs font-bold text-slate-700 dark:text-slate-300">Add a Monthly Bill</p>

            {/* Quick Presets */}
            <div className="flex flex-wrap gap-1.5">
              {RECURRING_TEMPLATES.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => handleApplyPreset(preset)}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1 text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:border-teal-400 hover:text-teal-700 dark:hover:text-teal-400 cursor-pointer"
                >
                  {preset.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Bill name (e.g., Monthly Rent)"
                className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-900 dark:text-white focus:border-teal-500 focus:outline-none"
                required
              />
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">
                  Rs.
                </span>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="Amount"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 pl-9 pr-3 py-2 text-xs font-bold text-slate-900 dark:text-white tabular-nums focus:border-teal-500 focus:outline-none"
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 focus:border-teal-500 focus:outline-none"
              >
                {EXPENSE_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>

              <select
                value={payerId}
                onChange={(e) => setPayerId(e.target.value)}
                className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 focus:border-teal-500 focus:outline-none"
              >
                {group.members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>

              <input
                type="number"
                min="1"
                max="28"
                value={dayOfMonth}
                onChange={(e) => setDayOfMonth(e.target.value)}
                title="Due day of month (1-28)"
                placeholder="Day (1-28)"
                className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 focus:border-teal-500 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-900 dark:bg-teal-600 py-2.5 text-xs font-bold text-white hover:opacity-90 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Save Monthly Bill
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
