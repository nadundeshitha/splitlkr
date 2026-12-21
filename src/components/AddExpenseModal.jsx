import React, { useMemo, useRef, useState } from 'react';
import { X, Plus, Trash2, Users, Camera, Check } from 'lucide-react';
import { EXPENSE_CATEGORIES, SPLIT_MODES, CategoryIcon } from '../data/constants.jsx';
import { calculateExpenseSplits, validatePayers } from '../lib/splitEngine.js';
import {
  formatLKR,
  SUPPORTED_CURRENCIES,
  getCurrencyMeta,
  evaluateAmountExpression,
} from '../lib/currency.js';
import { generateId } from '../data/storage.js';
import { normalizeScannedReceipt } from '../lib/receiptScanner.js';
import Avatar from './Avatar.jsx';
import ReceiptScannerPanel from './ReceiptScannerPanel.jsx';

function compressImageToDataUrl(file, maxWidth = 900) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxWidth / img.width);
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.72));
      };
      img.onerror = reject;
      img.src = String(reader.result);
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export default function AddExpenseModal({
  group,
  existingExpense,
  startWithScan = false,
  isSignedIn = false,
  onOpenAuth,
  onClose,
  onSave,
}) {
  const isEditing = Boolean(existingExpense);
  const allMemberIds = group.members.map((m) => m.id);
  const defaultPayerId = (group.members.find((m) => m.isMe) || group.members[0])?.id || '';

  const initPayers = existingExpense?.paidBy || { [defaultPayerId]: '' };
  const initMultiPayer = Object.keys(initPayers).filter((k) => Number(initPayers[k]) > 0).length > 1;

  const [description, setDescription] = useState(existingExpense?.description || '');
  const [amountInput, setAmountInput] = useState(
    existingExpense?.amount ? String(existingExpense.amount) : ''
  );
  const amountInputRef = useRef(null);
  const [currencyCode, setCurrencyCode] = useState('LKR');
  const [exchangeRate, setExchangeRate] = useState('1');

  const [category, setCategory] = useState(existingExpense?.category || 'food');
  const [date, setDate] = useState(
    existingExpense?.date
      ? new Date(existingExpense.date).toISOString().slice(0, 10)
      : new Date().toISOString().slice(0, 10)
  );
  const [notes, setNotes] = useState(existingExpense?.notes || '');
  const [receiptImage, setReceiptImage] = useState(existingExpense?.receiptImage || '');

  // Payer state
  const [isMultiPayer, setIsMultiPayer] = useState(initMultiPayer);
  const [singlePayerId, setSinglePayerId] = useState(
    Object.keys(initPayers)[0] || defaultPayerId
  );
  const [multiPayers, setMultiPayers] = useState(() =>
    Object.fromEntries(
      allMemberIds.map((id) => [id, initPayers[id] ? String(initPayers[id]) : ''])
    )
  );

  // Split mode state
  const [splitType, setSplitType] = useState(existingExpense?.splitType || 'equal');
  const [selectedIds, setSelectedIds] = useState(() => {
    if (existingExpense?.splits) {
      const ids = Object.keys(existingExpense.splits).filter(
        (id) => Number(existingExpense.splits[id]) > 0
      );
      if (ids.length) return ids;
    }
    return allMemberIds;
  });

  const [exactAmounts, setExactAmounts] = useState(() =>
    Object.fromEntries(
      allMemberIds.map((id) => [
        id,
        existingExpense?.splitType === 'exact' && existingExpense.splits?.[id]
          ? String(existingExpense.splits[id])
          : '',
      ])
    )
  );

  const [percentages, setPercentages] = useState(() => {
    if (existingExpense?.splitType === 'percentage' && existingExpense.amount > 0) {
      return Object.fromEntries(
        allMemberIds.map((id) => [
          id,
          (((Number(existingExpense.splits?.[id]) || 0) / existingExpense.amount) * 100).toFixed(1),
        ])
      );
    }
    const even = (100 / Math.max(1, allMemberIds.length)).toFixed(1);
    return Object.fromEntries(allMemberIds.map((id) => [id, even]));
  });

  const [shares, setShares] = useState(() =>
    Object.fromEntries(allMemberIds.map((id) => [id, 1]))
  );

  // Itemized state
  const [items, setItems] = useState(
    existingExpense?.items?.length
      ? existingExpense.items
      : [
          {
            id: generateId('item'),
            name: '',
            amount: '',
            assignedTo: [...allMemberIds],
          },
        ]
  );
  const [serviceChargePercent, setServiceChargePercent] = useState(
    existingExpense?.serviceChargePercent ?? 10
  );
  const [taxPercent, setTaxPercent] = useState(existingExpense?.taxPercent ?? 0);

  const [submitError, setSubmitError] = useState('');
  const [lastScanMeta, setLastScanMeta] = useState(null);

  // Evaluate arithmetic expression & convert foreign currency -> LKR
  const evaluatedForeignAmount = useMemo(
    () => evaluateAmountExpression(amountInput) ?? 0,
    [amountInput]
  );
  const isMathExpression = /[+\-*/()]/.test(amountInput.trim());
  const rateNum = currencyCode === 'LKR' ? 1 : Math.max(0, Number(exchangeRate) || 0);
  const convertedLKRAmount = useMemo(
    () => Math.round(evaluatedForeignAmount * rateNum * 100) / 100,
    [evaluatedForeignAmount, rateNum]
  );

  const handleCurrencyChange = (nextCode) => {
    setCurrencyCode(nextCode);
    const meta = getCurrencyMeta(nextCode);
    setExchangeRate(String(meta.defaultRateToLKR));
  };

  const handleInsertOperator = (op) => {
    setAmountInput((prev) => {
      const trimmed = prev.trimEnd();
      if (!trimmed) return prev;
      // Swap trailing operator cleanly if user taps a different one
      if (/[+\-*/]$/.test(trimmed)) {
        return `${trimmed.slice(0, -1).trimEnd()} ${op} `;
      }
      return `${trimmed} ${op} `;
    });
    amountInputRef.current?.focus();
  };

  const handleEvaluateNow = () => {
    if (isMathExpression && evaluatedForeignAmount > 0) {
      setAmountInput(String(evaluatedForeignAmount));
    }
    amountInputRef.current?.focus();
  };

  const handleReceiptScanned = (rawResult, thumbDataUrl) => {
    const normalized = normalizeScannedReceipt(rawResult, allMemberIds);
    setDescription(normalized.merchant);
    setCategory(normalized.category);
    if (normalized.date) setDate(normalized.date);
    if (normalized.items.length > 0) {
      setSplitType('itemized');
      setItems(normalized.items);
      setServiceChargePercent(normalized.serviceChargePercent);
      setTaxPercent(normalized.taxPercent);
    }
    if (normalized.notes) setNotes(normalized.notes);
    if (thumbDataUrl) setReceiptImage(thumbDataUrl);
    setLastScanMeta({
      printedTotal: normalized.printedTotal,
      totalDiff: normalized.totalDiff,
      isExactMatch: normalized.isExactMatch,
      itemCount: normalized.items.length,
    });
    setSubmitError('');
  };

  // Live Split Calculation Preview
  const splitPreview = useMemo(() => {
    return calculateExpenseSplits({
      totalAmount: convertedLKRAmount,
      splitType,
      participantIds: splitType === 'equal' ? selectedIds : allMemberIds,
      exactAmounts,
      percentages,
      shares,
      items,
      serviceChargePercent,
      taxPercent,
    });
  }, [
    convertedLKRAmount,
    splitType,
    selectedIds,
    allMemberIds,
    exactAmounts,
    percentages,
    shares,
    items,
    serviceChargePercent,
    taxPercent,
  ]);

  const effectiveTotal = splitType === 'itemized' ? splitPreview.total : convertedLKRAmount;

  const toggleParticipant = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleAddItem = () => {
    setItems((prev) => [
      ...prev,
      { id: generateId('item'), name: '', amount: '', assignedTo: [...allMemberIds] },
    ]);
  };

  const handleUpdateItem = (itemId, patch) => {
    setItems((prev) => prev.map((it) => (it.id === itemId ? { ...it, ...patch } : it)));
  };

  const handleToggleItemMember = (itemId, memberId) => {
    setItems((prev) =>
      prev.map((it) => {
        if (it.id !== itemId) return it;
        const exists = it.assignedTo.includes(memberId);
        return {
          ...it,
          assignedTo: exists
            ? it.assignedTo.filter((x) => x !== memberId)
            : [...it.assignedTo, memberId],
        };
      })
    );
  };

  const handleSetAllItemMembers = (itemId) => {
    setItems((prev) =>
      prev.map((it) => {
        if (it.id !== itemId) return it;
        const allSelected = it.assignedTo.length === allMemberIds.length;
        return {
          ...it,
          assignedTo: allSelected ? [defaultPayerId] : [...allMemberIds],
        };
      })
    );
  };

  const handleRemoveItem = (itemId) => {
    setItems((prev) => (prev.length > 1 ? prev.filter((it) => it.id !== itemId) : prev));
  };

  const handleImageUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageToDataUrl(file);
      setReceiptImage(dataUrl);
    } catch {
      setSubmitError('Could not load that image. Try a standard JPG or PNG photo.');
    }
    e.target.value = '';
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    setSubmitError('');

    if (!description.trim()) {
      setSubmitError('Enter a description for this expense.');
      return;
    }

    if (splitPreview.error) {
      setSubmitError(splitPreview.error);
      return;
    }

    let paidBy = {};
    if (isMultiPayer) {
      for (const id of allMemberIds) {
        const val = Number(multiPayers[id]) || 0;
        if (val > 0) paidBy[id] = Math.round(val * 100) / 100;
      }
      const payerErr = validatePayers(paidBy, effectiveTotal);
      if (payerErr) {
        setSubmitError(payerErr);
        return;
      }
    } else {
      paidBy = { [singlePayerId]: effectiveTotal };
    }

    const currencyNote =
      splitType !== 'itemized' && currencyCode !== 'LKR'
        ? `Original: ${currencyCode} ${evaluatedForeignAmount.toFixed(2)} @ ${rateNum} LKR`
        : '';
    const finalNotes = [currencyNote, notes.trim()].filter(Boolean).join(' • ');

    const payload = {
      id: existingExpense?.id || generateId('exp'),
      groupId: group.id,
      description: description.trim(),
      amount: effectiveTotal,
      category,
      splitType,
      paidBy,
      splits: splitPreview.splits,
      date: new Date(date + 'T12:00:00').toISOString(),
      notes: finalNotes,
      receiptImage: receiptImage || undefined,
      isSettlement: false,
      ...(splitType === 'itemized'
        ? {
            items: items
              .filter((it) => Number(it.amount) > 0)
              .map((it) => ({
                ...it,
                name: it.name.trim() || 'Item',
                amount: Number(it.amount),
              })),
            serviceChargePercent: Number(serviceChargePercent) || 0,
            taxPercent: Number(taxPercent) || 0,
          }
        : {}),
    };

    onSave(payload, isEditing);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/55 backdrop-blur-xs p-0 sm:p-4">
      <div className="w-full sm:max-w-xl rounded-t-3xl sm:rounded-3xl bg-white dark:bg-slate-900 shadow-2xl overflow-hidden max-h-[94vh] flex flex-col border border-slate-200/80 dark:border-slate-800">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 px-5 py-4 shrink-0">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            {isEditing ? 'Edit Expense' : 'Add Expense'}
          </h2>
          <button
            onClick={onClose}
            className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Form Body */}
        <form onSubmit={handleSubmit} className="p-5 space-y-5 overflow-y-auto flex-1">
          {!isEditing && (
            <ReceiptScannerPanel
              defaultOpen={startWithScan}
              isSignedIn={isSignedIn}
              onOpenAuth={onOpenAuth}
              onScanComplete={handleReceiptScanned}
              lastScanMeta={lastScanMeta}
            />
          )}

          {/* Description & Amount */}
          <div className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                Description
              </label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="e.g., Dinner, Groceries, Transport, Rent"
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2.5 text-sm font-semibold text-slate-900 dark:text-white focus:border-teal-500 focus:outline-none"
                required
              />
            </div>

            {splitType !== 'itemized' ? (
              <div className="space-y-2.5">
                <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-2.5">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                      Amount
                    </label>
                    <div className="flex gap-1.5">
                      <select
                        value={currencyCode}
                        onChange={(e) => handleCurrencyChange(e.target.value)}
                        className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-2.5 text-xs font-bold text-slate-700 dark:text-slate-200 focus:border-teal-500 focus:outline-none"
                        title="Expense currency"
                      >
                        {SUPPORTED_CURRENCIES.map((c) => (
                          <option key={c.code} value={c.code}>
                            {c.code}
                          </option>
                        ))}
                      </select>
                      <input
                        ref={amountInputRef}
                        type="text"
                        inputMode="decimal"
                        value={amountInput}
                        onChange={(e) => setAmountInput(e.target.value)}
                        onBlur={() => {
                          if (isMathExpression && evaluatedForeignAmount > 0) {
                            setAmountInput(String(evaluatedForeignAmount));
                          }
                        }}
                        placeholder="0.00"
                        className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2.5 text-lg font-extrabold text-slate-900 dark:text-white tabular-nums focus:border-teal-500 focus:outline-none"
                        required
                      />
                    </div>

                    {/* Compact Math Operator Bar (keeps mobile number pad open!) */}
                    <div className="mt-1.5 flex items-center gap-1.5">
                      {[
                        { op: '+', label: '+' },
                        { op: '-', label: '−' },
                        { op: '*', label: '×' },
                        { op: '/', label: '÷' },
                      ].map(({ op, label }) => (
                        <button
                          key={op}
                          type="button"
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => handleInsertOperator(op)}
                          className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 py-1 text-sm font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 active:scale-95 transition cursor-pointer"
                          aria-label={`Insert ${label}`}
                        >
                          {label}
                        </button>
                      ))}
                      {isMathExpression && (
                        <button
                          type="button"
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={handleEvaluateNow}
                          className="flex-1 rounded-lg bg-teal-600 py-1 text-sm font-bold text-white hover:bg-teal-700 active:scale-95 transition cursor-pointer"
                          aria-label="Calculate total"
                        >
                          =
                        </button>
                      )}
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                      Date
                    </label>
                    <input
                      type="date"
                      value={date}
                      onChange={(e) => setDate(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2.5 text-sm font-medium text-slate-800 dark:text-white focus:border-teal-500 focus:outline-none"
                    />
                  </div>
                </div>

                {/* Live Expression Result / Multi-Currency Conversion Strip */}
                {(isMathExpression || currencyCode !== 'LKR') && (
                  <div className="rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                    {currencyCode !== 'LKR' ? (
                      <div className="flex items-center gap-2">
                        <span className="text-slate-500 dark:text-slate-400">
                          1 {currencyCode} =
                        </span>
                        <input
                          type="number"
                          step="0.1"
                          min="0"
                          value={exchangeRate}
                          onChange={(e) => setExchangeRate(e.target.value)}
                          className="w-20 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-xs font-bold text-slate-900 dark:text-white tabular-nums"
                        />
                        <span className="text-slate-500 dark:text-slate-400">LKR</span>
                      </div>
                    ) : (
                      <span className="text-slate-500 dark:text-slate-400">Calculated total</span>
                    )}
                    <span className="font-extrabold text-teal-700 dark:text-teal-400 tabular-nums">
                      = {formatLKR(convertedLKRAmount)}
                    </span>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex items-center justify-between rounded-2xl bg-teal-50 dark:bg-teal-500/15 border border-teal-200 dark:border-teal-500/30 px-4 py-3">
                <div>
                  <p className="text-[11px] font-semibold text-teal-700 dark:text-teal-300">
                    Itemized Total
                  </p>
                  <p className="text-xl font-extrabold text-teal-950 dark:text-white tabular-nums">
                    {formatLKR(splitPreview.total)}
                  </p>
                </div>
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="rounded-xl border border-teal-200 dark:border-teal-500/30 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200"
                />
              </div>
            )}
          </div>

          {/* Category Selector */}
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5">
              Category
            </label>
            <div className="flex flex-wrap gap-1.5">
              {EXPENSE_CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategory(cat.id)}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                    category === cat.id
                      ? 'border-teal-500 bg-teal-50 dark:bg-teal-500/15 text-teal-900 dark:text-teal-300'
                      : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700'
                  }`}
                >
                  <CategoryIcon category={cat.id} className="w-3.5 h-3.5" />
                  <span>{cat.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Paid By */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3.5 space-y-2.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Paid By
              </label>
              <button
                type="button"
                onClick={() => setIsMultiPayer((p) => !p)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 dark:text-teal-400 hover:underline cursor-pointer"
              >
                <Users className="w-3.5 h-3.5" />
                {isMultiPayer ? 'Single payer' : 'Multiple payers'}
              </button>
            </div>

            {!isMultiPayer ? (
              <select
                value={singlePayerId}
                onChange={(e) => setSinglePayerId(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm font-semibold text-slate-800 dark:text-white focus:border-teal-500 focus:outline-none"
              >
                {group.members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} ({formatLKR(effectiveTotal, { compactDecimals: true })})
                  </option>
                ))}
              </select>
            ) : (
              <div className="space-y-2">
                {group.members.map((m) => (
                  <div key={m.id} className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <Avatar name={m.name} color={m.color} size="xs" />
                      <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 truncate">
                        {m.name}
                      </span>
                    </div>
                    <div className="relative w-32">
                      <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[11px] font-bold text-slate-400">
                        Rs.
                      </span>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        value={multiPayers[m.id] || ''}
                        onChange={(e) =>
                          setMultiPayers((prev) => ({ ...prev, [m.id]: e.target.value }))
                        }
                        placeholder="0"
                        className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 pl-8 pr-2 py-1.5 text-xs font-bold text-right text-slate-900 dark:text-white tabular-nums focus:border-teal-500 focus:outline-none"
                      />
                    </div>
                  </div>
                ))}
                {effectiveTotal > 0 && (
                  <p className="text-[11px] text-right font-semibold text-slate-500 dark:text-slate-400">
                    {validatePayers(multiPayers, effectiveTotal) || 'Matches bill total'}
                  </p>
                )}
              </div>
            )}
          </div>

          {/* SPLIT MODE */}
          <div className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5">
                Split Method
              </label>
              <div className="grid grid-cols-5 gap-1 rounded-2xl bg-slate-100 dark:bg-slate-800 p-1">
                {SPLIT_MODES.map((mode) => (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() => setSplitType(mode.id)}
                    className={`rounded-xl py-2 px-1 text-center transition cursor-pointer ${
                      splitType === mode.id
                        ? 'bg-white dark:bg-slate-900 text-teal-700 dark:text-teal-400 shadow-xs font-bold'
                        : 'text-slate-600 dark:text-slate-400 font-semibold hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <div className="text-xs">{mode.label}</div>
                  </button>
                ))}
              </div>
            </div>

            {splitType === 'equal' && (
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden">
                {group.members.map((m) => {
                  const checked = selectedIds.includes(m.id);
                  const share = splitPreview.splits[m.id] || 0;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => toggleParticipant(m.id)}
                      className="w-full flex items-center justify-between px-3.5 py-2.5 hover:bg-slate-50 dark:hover:bg-slate-800/60 cursor-pointer"
                    >
                      <div className="flex items-center gap-2.5">
                        <span
                          className={`flex h-5 w-5 items-center justify-center rounded-md border transition ${
                            checked
                              ? 'border-teal-600 bg-teal-600 text-white'
                              : 'border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800'
                          }`}
                        >
                          {checked && <Check className="w-3.5 h-3.5" />}
                        </span>
                        <Avatar name={m.name} color={m.color} size="xs" />
                        <span className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                          {m.name}
                        </span>
                      </div>
                      <span className="text-xs font-bold tabular-nums text-slate-600 dark:text-slate-300">
                        {checked ? formatLKR(share) : 'Rs. 0.00'}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {splitType === 'exact' && (
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 p-3.5 space-y-2.5">
                {group.members.map((m) => (
                  <div key={m.id} className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <Avatar name={m.name} color={m.color} size="xs" />
                      <span className="text-sm font-semibold text-slate-800 dark:text-slate-200 truncate">
                        {m.name}
                      </span>
                    </div>
                    <div className="relative w-32">
                      <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">
                        Rs.
                      </span>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        value={exactAmounts[m.id] || ''}
                        onChange={(e) =>
                          setExactAmounts((prev) => ({ ...prev, [m.id]: e.target.value }))
                        }
                        placeholder="0.00"
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 pl-9 pr-2.5 py-1.5 text-sm font-bold text-right text-slate-900 dark:text-white tabular-nums focus:border-teal-500 focus:outline-none"
                      />
                    </div>
                  </div>
                ))}
                {splitPreview.error ? (
                  <p className="text-xs font-semibold text-rose-600 dark:text-rose-400 text-right">
                    {splitPreview.error}
                  </p>
                ) : (
                  <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 text-right">
                    Matches {formatLKR(effectiveTotal)}
                  </p>
                )}
              </div>
            )}

            {splitType === 'percentage' && (
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 p-3.5 space-y-2.5">
                {group.members.map((m) => (
                  <div key={m.id} className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <Avatar name={m.name} color={m.color} size="xs" />
                      <div>
                        <p className="text-sm font-semibold text-slate-800 dark:text-slate-200 truncate">
                          {m.name}
                        </p>
                        <p className="text-[11px] text-slate-400 tabular-nums">
                          {formatLKR(splitPreview.splits[m.id] || 0)}
                        </p>
                      </div>
                    </div>
                    <div className="relative w-24">
                      <input
                        type="number"
                        step="0.1"
                        min="0"
                        max="100"
                        value={percentages[m.id] ?? ''}
                        onChange={(e) =>
                          setPercentages((prev) => ({ ...prev, [m.id]: e.target.value }))
                        }
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 pl-2.5 pr-7 py-1.5 text-sm font-bold text-right text-slate-900 dark:text-white tabular-nums focus:border-teal-500 focus:outline-none"
                      />
                      <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">
                        %
                      </span>
                    </div>
                  </div>
                ))}
                {splitPreview.error ? (
                  <p className="text-xs font-semibold text-rose-600 dark:text-rose-400 text-right">
                    {splitPreview.error}
                  </p>
                ) : (
                  <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 text-right">
                    Totals 100%
                  </p>
                )}
              </div>
            )}

            {splitType === 'shares' && (
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 p-3.5 space-y-2.5">
                {group.members.map((m) => (
                  <div key={m.id} className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <Avatar name={m.name} color={m.color} size="xs" />
                      <div>
                        <p className="text-sm font-semibold text-slate-800 dark:text-slate-200 truncate">
                          {m.name}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                          {formatLKR(splitPreview.splits[m.id] || 0)}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          setShares((p) => ({
                            ...p,
                            [m.id]: Math.max(0, (Number(p[m.id]) || 0) - 1),
                          }))
                        }
                        className="h-8 w-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer"
                      >
                        −
                      </button>
                      <span className="w-9 text-center text-sm font-extrabold text-slate-900 dark:text-white tabular-nums">
                        {shares[m.id] || 0}x
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setShares((p) => ({ ...p, [m.id]: (Number(p[m.id]) || 0) + 1 }))
                        }
                        className="h-8 w-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer"
                      >
                        +
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {splitType === 'itemized' && (
              <div className="space-y-3">
                <div className="space-y-2.5">
                  {items.map((item, idx) => (
                    <div
                      key={item.id}
                      className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3 space-y-2.5"
                    >
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={item.name}
                          onChange={(e) => handleUpdateItem(item.id, { name: e.target.value })}
                          placeholder={`Item ${idx + 1}`}
                          className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-800 dark:text-white focus:border-teal-500 focus:outline-none"
                        />
                        <div className="relative w-28">
                          <span className="absolute left-2 top-1/2 -translate-y-1/2 text-[11px] font-bold text-slate-400">
                            Rs.
                          </span>
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            value={item.amount}
                            onChange={(e) => handleUpdateItem(item.id, { amount: e.target.value })}
                            placeholder="0"
                            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 pl-7 pr-2 py-1.5 text-xs font-bold text-right text-slate-900 dark:text-white tabular-nums focus:border-teal-500 focus:outline-none"
                          />
                        </div>
                        {items.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleRemoveItem(item.id)}
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 dark:hover:bg-rose-500/15 hover:text-rose-600 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[10px] font-bold uppercase text-slate-400 mr-0.5">
                          Shared by:
                        </span>
                        {group.members.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleSetAllItemMembers(item.id)}
                            className="rounded-full bg-slate-200/80 dark:bg-slate-700 px-2 py-1 text-[10px] font-bold text-slate-700 dark:text-slate-200 hover:opacity-80 cursor-pointer"
                          >
                            {item.assignedTo.length === allMemberIds.length ? 'Only 1' : 'All'}
                          </button>
                        )}
                        {group.members.map((m) => {
                          const assigned = item.assignedTo.includes(m.id);
                          return (
                            <button
                              key={m.id}
                              type="button"
                              onClick={() => handleToggleItemMember(item.id, m.id)}
                              className={`rounded-full px-2.5 py-1 text-[11px] font-bold transition cursor-pointer ${
                                assigned
                                  ? 'bg-teal-600 text-white'
                                  : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400'
                              }`}
                            >
                              {m.name.split(' ')[0]}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={handleAddItem}
                  className="w-full rounded-xl border border-dashed border-slate-300 dark:border-slate-700 py-2 text-xs font-bold text-teal-700 dark:text-teal-400 hover:bg-teal-50/50 dark:hover:bg-teal-500/10 inline-flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add Item
                </button>

                <div className="grid grid-cols-2 gap-2.5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3">
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                        Service Charge %
                      </label>
                      <button
                        type="button"
                        onClick={() => setServiceChargePercent(serviceChargePercent === 10 ? 0 : 10)}
                        className="text-[10px] font-bold text-teal-600 dark:text-teal-400 hover:underline cursor-pointer"
                      >
                        {serviceChargePercent === 10 ? '0%' : '10%'}
                      </button>
                    </div>
                    <input
                      type="number"
                      step="0.5"
                      min="0"
                      max="30"
                      value={serviceChargePercent}
                      onChange={(e) => setServiceChargePercent(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-bold text-slate-900 dark:text-white tabular-nums focus:border-teal-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                      Tax / VAT %
                    </label>
                    <input
                      type="number"
                      step="0.5"
                      min="0"
                      max="30"
                      value={taxPercent}
                      onChange={(e) => setTaxPercent(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-bold text-slate-900 dark:text-white tabular-nums focus:border-teal-500 focus:outline-none"
                    />
                  </div>
                </div>

                {!splitPreview.error && Object.keys(splitPreview.splits).length > 0 && (
                  <div className="rounded-2xl bg-slate-900 dark:bg-slate-950 text-white p-3.5 space-y-1.5 text-xs border border-slate-800">
                    <div className="flex justify-between text-slate-300">
                      <span>Subtotal</span>
                      <span className="tabular-nums">{formatLKR(splitPreview.subtotal)}</span>
                    </div>
                    {splitPreview.serviceChargeAmount > 0 && (
                      <div className="flex justify-between text-teal-300">
                        <span>Service Charge ({serviceChargePercent}%)</span>
                        <span className="tabular-nums">
                          +{formatLKR(splitPreview.serviceChargeAmount)}
                        </span>
                      </div>
                    )}
                    {splitPreview.taxAmount > 0 && (
                      <div className="flex justify-between text-teal-300">
                        <span>Tax / VAT ({taxPercent}%)</span>
                        <span className="tabular-nums">+{formatLKR(splitPreview.taxAmount)}</span>
                      </div>
                    )}
                    <div className="border-t border-slate-700 pt-2 mt-1 space-y-1">
                      {group.members.map((m) =>
                        splitPreview.splits[m.id] ? (
                          <div key={m.id} className="flex justify-between font-bold">
                            <span>{m.name}</span>
                            <span className="tabular-nums text-emerald-300">
                              {formatLKR(splitPreview.splits[m.id])}
                            </span>
                          </div>
                        ) : null
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Notes & Photo */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                Notes (optional)
              </label>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Add details..."
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-800 dark:text-white focus:border-teal-500 focus:outline-none resize-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                Receipt Photo (optional)
              </label>
              {receiptImage ? (
                <div className="rounded-xl border border-slate-200 dark:border-slate-700 p-1.5 bg-slate-50 dark:bg-slate-800 flex items-center gap-2">
                  <img
                    src={receiptImage}
                    alt="Receipt preview"
                    className="h-12 w-12 rounded-lg object-cover"
                  />
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-200 flex-1">
                    Attached
                  </span>
                  <button
                    type="button"
                    onClick={() => setReceiptImage('')}
                    className="rounded-lg p-1 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/15 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <label className="flex h-[58px] items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:border-teal-400 hover:text-teal-700 dark:hover:text-teal-400 cursor-pointer transition">
                  <Camera className="w-4 h-4" />
                  Attach Photo
                  <input
                    type="file"
                    accept="image/*"
                    capture="environment"
                    onChange={handleImageUpload}
                    className="hidden"
                  />
                </label>
              )}
            </div>
          </div>

          {submitError && (
            <div className="rounded-xl bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/30 px-3.5 py-2.5 text-xs font-semibold text-rose-700 dark:text-rose-300">
              {submitError}
            </div>
          )}

          <div className="flex gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 py-3 text-sm font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="flex-1 rounded-xl bg-teal-600 py-3 text-sm font-bold text-white hover:bg-teal-700 cursor-pointer"
            >
              {isEditing ? 'Update Expense' : 'Save Expense'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
