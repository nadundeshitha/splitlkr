import React, { useMemo, useState } from 'react';
import { X, Plus, Trash2, Users, Camera, Check } from 'lucide-react';
import { EXPENSE_CATEGORIES, SPLIT_MODES } from '../data/constants.js';
import { calculateExpenseSplits, validatePayers } from '../lib/splitEngine.js';
import { formatLKR } from '../lib/currency.js';
import { generateId } from '../data/storage.js';
import { normalizeScannedReceipt } from '../lib/receiptScanner.js';
import Avatar from './Avatar.jsx';
import ReceiptScannerPanel from './ReceiptScannerPanel.jsx';

/**
 * Compress an uploaded receipt image into a lightweight JPEG data URL
 * so localStorage stays fast and never hits quota limits.
 */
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
  onClose,
  onSave,
}) {
  const isEditing = Boolean(existingExpense);
  const allMemberIds = group.members.map((m) => m.id);
  const defaultPayerId = (group.members.find((m) => m.isMe) || group.members[0])?.id || '';

  // Initialize from existingExpense if editing
  const initPayers = existingExpense?.paidBy || { [defaultPayerId]: '' };
  const initMultiPayer = Object.keys(initPayers).filter((k) => Number(initPayers[k]) > 0).length > 1;

  const [description, setDescription] = useState(existingExpense?.description || '');
  const [amount, setAmount] = useState(
    existingExpense?.amount ? String(existingExpense.amount) : ''
  );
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
      totalAmount: Number(amount) || 0,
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
    amount,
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

  const effectiveTotal = splitType === 'itemized' ? splitPreview.total : Number(amount) || 0;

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
      setSubmitError('Please enter a description (e.g., "Dinner at Café Chill").');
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
      notes: notes.trim(),
      receiptImage: receiptImage || undefined,
      isSettlement: false,
      ...(splitType === 'itemized'
        ? {
            items: items
              .filter((it) => Number(it.amount) > 0)
              .map((it) => ({
                ...it,
                name: it.name.trim() || 'Bill item',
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
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 backdrop-blur-xs p-0 sm:p-4">
      <div className="w-full sm:max-w-xl rounded-t-3xl sm:rounded-3xl bg-white shadow-2xl overflow-hidden max-h-[94vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 shrink-0">
          <h2 className="text-base font-extrabold text-slate-900">
            {isEditing ? 'Edit Expense' : 'Add New Expense'}
          </h2>
          <button
            onClick={onClose}
            className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Form Body */}
        <form onSubmit={handleSubmit} className="p-5 space-y-5 overflow-y-auto flex-1">
          {/* Gemini AI Bill Photo Scanner */}
          {!isEditing && (
            <ReceiptScannerPanel
              defaultOpen={startWithScan}
              onScanComplete={handleReceiptScanned}
              lastScanMeta={lastScanMeta}
            />
          )}

          {/* Description & Total */}
          <div className="space-y-3">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Description</label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="e.g., Kottu Dinner, KDH Van Fuel, CEB Bill"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-semibold text-slate-900 focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                required
              />
            </div>

            {splitType !== 'itemized' ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">
                    Total Amount (LKR)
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
                      onChange={(e) => setAmount(e.target.value)}
                      placeholder="0.00"
                      className="w-full rounded-xl border border-slate-200 pl-11 pr-3 py-2.5 text-lg font-extrabold text-slate-900 tabular-nums focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                      required
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Date</label>
                  <input
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-medium text-slate-800 focus:border-teal-500 focus:outline-none"
                  />
                </div>
              </div>
            ) : (
              <div className="flex items-center justify-between rounded-2xl bg-teal-50 border border-teal-200 px-4 py-3">
                <div>
                  <p className="text-[11px] font-semibold text-teal-700">
                    Auto-calculated Itemized Grand Total
                  </p>
                  <p className="text-xl font-extrabold text-teal-900 tabular-nums">
                    {formatLKR(splitPreview.total)}
                  </p>
                </div>
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="rounded-xl border border-teal-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700"
                />
              </div>
            )}
          </div>

          {/* Category Selector */}
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1.5">Category</label>
            <div className="flex flex-wrap gap-1.5">
              {EXPENSE_CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategory(cat.id)}
                  className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                    category === cat.id
                      ? 'border-teal-500 bg-teal-50 text-teal-900'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <span>{cat.emoji}</span>
                  <span>{cat.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Paid By (Single vs Multi-Payer) */}
          <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-2.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-slate-700">Paid By</label>
              <button
                type="button"
                onClick={() => setIsMultiPayer((p) => !p)}
                className="inline-flex items-center gap-1 text-xs font-bold text-teal-700 hover:underline cursor-pointer"
              >
                <Users className="w-3.5 h-3.5" />
                {isMultiPayer ? 'Switch to single payer' : 'Multiple people paid?'}
              </button>
            </div>

            {!isMultiPayer ? (
              <select
                value={singlePayerId}
                onChange={(e) => setSinglePayerId(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-800 focus:border-teal-500 focus:outline-none"
              >
                {group.members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} paid full amount ({formatLKR(effectiveTotal, { compactDecimals: true })})
                  </option>
                ))}
              </select>
            ) : (
              <div className="space-y-2">
                {group.members.map((m) => (
                  <div key={m.id} className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <Avatar name={m.name} color={m.color} size="xs" />
                      <span className="text-xs font-semibold text-slate-700 truncate">{m.name}</span>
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
                        className="w-full rounded-lg border border-slate-200 bg-white pl-8 pr-2 py-1.5 text-xs font-bold text-right tabular-nums focus:border-teal-500 focus:outline-none"
                      />
                    </div>
                  </div>
                ))}
                {effectiveTotal > 0 && (
                  <p className="text-[11px] text-right font-semibold text-slate-500">
                    {validatePayers(multiPayers, effectiveTotal) || '✓ Payers match bill total!'}
                  </p>
                )}
              </div>
            )}
          </div>

          {/* SPLIT MODE SELECTOR (All 5 Split Modes + Multi-Payer = 6 Splitwise Modes) */}
          <div className="space-y-3">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1.5">Split Mode</label>
              <div className="grid grid-cols-5 gap-1 rounded-2xl bg-slate-100 p-1">
                {SPLIT_MODES.map((mode) => (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() => setSplitType(mode.id)}
                    className={`rounded-xl py-2 px-1 text-center transition cursor-pointer ${
                      splitType === mode.id
                        ? 'bg-white text-teal-700 shadow-xs font-extrabold'
                        : 'text-slate-600 font-semibold hover:text-slate-900'
                    }`}
                  >
                    <div className="text-xs">{mode.short}</div>
                    <div className="text-[10px] truncate">{mode.label}</div>
                  </button>
                ))}
              </div>
            </div>

            {/* MODE 1: EQUAL */}
            {splitType === 'equal' && (
              <div className="rounded-2xl border border-slate-200 divide-y divide-slate-100 overflow-hidden">
                {group.members.map((m) => {
                  const checked = selectedIds.includes(m.id);
                  const share = splitPreview.splits[m.id] || 0;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => toggleParticipant(m.id)}
                      className="w-full flex items-center justify-between px-3.5 py-2.5 hover:bg-slate-50 cursor-pointer"
                    >
                      <div className="flex items-center gap-2.5">
                        <span
                          className={`flex h-5 w-5 items-center justify-center rounded-md border transition ${
                            checked
                              ? 'border-teal-600 bg-teal-600 text-white'
                              : 'border-slate-300 bg-white'
                          }`}
                        >
                          {checked && <Check className="w-3.5 h-3.5" />}
                        </span>
                        <Avatar name={m.name} color={m.color} size="xs" />
                        <span className="text-sm font-semibold text-slate-800">{m.name}</span>
                      </div>
                      <span className="text-xs font-bold tabular-nums text-slate-600">
                        {checked ? formatLKR(share) : 'Rs. 0.00'}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {/* MODE 2: EXACT AMOUNTS */}
            {splitType === 'exact' && (
              <div className="rounded-2xl border border-slate-200 p-3.5 space-y-2.5">
                {group.members.map((m) => (
                  <div key={m.id} className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <Avatar name={m.name} color={m.color} size="xs" />
                      <span className="text-sm font-semibold text-slate-800 truncate">{m.name}</span>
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
                        className="w-full rounded-xl border border-slate-200 pl-9 pr-2.5 py-1.5 text-sm font-bold text-right tabular-nums focus:border-teal-500 focus:outline-none"
                      />
                    </div>
                  </div>
                ))}
                {splitPreview.error ? (
                  <p className="text-xs font-semibold text-rose-600 text-right">{splitPreview.error}</p>
                ) : (
                  <p className="text-xs font-semibold text-emerald-600 text-right">
                    ✓ Exact amounts match {formatLKR(effectiveTotal)}
                  </p>
                )}
              </div>
            )}

            {/* MODE 3: PERCENTAGES */}
            {splitType === 'percentage' && (
              <div className="rounded-2xl border border-slate-200 p-3.5 space-y-2.5">
                {group.members.map((m) => (
                  <div key={m.id} className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <Avatar name={m.name} color={m.color} size="xs" />
                      <div>
                        <p className="text-sm font-semibold text-slate-800 truncate">{m.name}</p>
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
                        className="w-full rounded-xl border border-slate-200 pl-2.5 pr-7 py-1.5 text-sm font-bold text-right tabular-nums focus:border-teal-500 focus:outline-none"
                      />
                      <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">
                        %
                      </span>
                    </div>
                  </div>
                ))}
                {splitPreview.error ? (
                  <p className="text-xs font-semibold text-rose-600 text-right">{splitPreview.error}</p>
                ) : (
                  <p className="text-xs font-semibold text-emerald-600 text-right">✓ Totals 100%</p>
                )}
              </div>
            )}

            {/* MODE 4: SHARES */}
            {splitType === 'shares' && (
              <div className="rounded-2xl border border-slate-200 p-3.5 space-y-2.5">
                {group.members.map((m) => (
                  <div key={m.id} className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <Avatar name={m.name} color={m.color} size="xs" />
                      <div>
                        <p className="text-sm font-semibold text-slate-800 truncate">{m.name}</p>
                        <p className="text-[11px] text-slate-500 tabular-nums">
                          {formatLKR(splitPreview.splits[m.id] || 0)}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          setShares((p) => ({ ...p, [m.id]: Math.max(0, (Number(p[m.id]) || 0) - 1) }))
                        }
                        className="h-8 w-8 rounded-lg border border-slate-200 bg-slate-50 font-bold text-slate-700 hover:bg-slate-100 cursor-pointer"
                      >
                        −
                      </button>
                      <span className="w-9 text-center text-sm font-extrabold tabular-nums">
                        {shares[m.id] || 0}x
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setShares((p) => ({ ...p, [m.id]: (Number(p[m.id]) || 0) + 1 }))
                        }
                        className="h-8 w-8 rounded-lg border border-slate-200 bg-slate-50 font-bold text-slate-700 hover:bg-slate-100 cursor-pointer"
                      >
                        +
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* MODE 5: ITEMIZED BILL SPLIT + SERVICE CHARGE & TAX */}
            {splitType === 'itemized' && (
              <div className="space-y-3">
                <div className="space-y-2.5">
                  {items.map((item, idx) => (
                    <div
                      key={item.id}
                      className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3 space-y-2.5"
                    >
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={item.name}
                          onChange={(e) => handleUpdateItem(item.id, { name: e.target.value })}
                          placeholder={`Item ${idx + 1} (e.g., Cheese Kottu)`}
                          className="flex-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 focus:border-teal-500 focus:outline-none"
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
                            className="w-full rounded-xl border border-slate-200 bg-white pl-7 pr-2 py-1.5 text-xs font-bold text-right tabular-nums focus:border-teal-500 focus:outline-none"
                          />
                        </div>
                        {items.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleRemoveItem(item.id)}
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>

                      {/* Assign members to this item */}
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[10px] font-bold uppercase text-slate-400 mr-0.5">
                          Shared by:
                        </span>
                        {group.members.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleSetAllItemMembers(item.id)}
                            className="rounded-full bg-slate-200/80 px-2 py-1 text-[10px] font-bold text-slate-700 hover:bg-slate-300/80 cursor-pointer"
                            title="Toggle everyone on this item"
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
                                  : 'bg-white border border-slate-200 text-slate-500 hover:border-slate-300'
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
                  className="w-full rounded-xl border border-dashed border-teal-300 bg-teal-50/40 py-2 text-xs font-bold text-teal-700 hover:bg-teal-50 inline-flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add Another Item
                </button>

                {/* Service Charge & Tax Controls (Sri Lanka Restaurant friendly!) */}
                <div className="grid grid-cols-2 gap-2.5 rounded-2xl border border-slate-200 bg-white p-3">
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-[11px] font-bold text-slate-600">Service Charge %</label>
                      <button
                        type="button"
                        onClick={() => setServiceChargePercent(serviceChargePercent === 10 ? 0 : 10)}
                        className="text-[10px] font-bold text-teal-600 hover:underline cursor-pointer"
                      >
                        {serviceChargePercent === 10 ? 'Set 0%' : 'Set 10%'}
                      </button>
                    </div>
                    <input
                      type="number"
                      step="0.5"
                      min="0"
                      max="30"
                      value={serviceChargePercent}
                      onChange={(e) => setServiceChargePercent(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-bold tabular-nums focus:border-teal-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      Tax / VAT %
                    </label>
                    <input
                      type="number"
                      step="0.5"
                      min="0"
                      max="30"
                      value={taxPercent}
                      onChange={(e) => setTaxPercent(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-bold tabular-nums focus:border-teal-500 focus:outline-none"
                    />
                  </div>
                </div>

                {/* Live Itemized Per-Person Breakdown */}
                {!splitPreview.error && Object.keys(splitPreview.splits).length > 0 && (
                  <div className="rounded-2xl bg-slate-900 text-white p-3.5 space-y-1.5 text-xs">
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

          {/* Notes & Receipt Photo Attachment (Feature #9) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">
                Notes (optional)
              </label>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Add any details or bill reference..."
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-800 focus:border-teal-500 focus:outline-none resize-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">
                Bill Photo Attachment (optional)
              </label>
              {receiptImage ? (
                <div className="relative rounded-xl border border-slate-200 p-1.5 bg-slate-50 flex items-center gap-2">
                  <img
                    src={receiptImage}
                    alt="Receipt preview"
                    className="h-12 w-12 rounded-lg object-cover"
                  />
                  <span className="text-xs font-semibold text-slate-700 flex-1">
                    Photo attached
                  </span>
                  <button
                    type="button"
                    onClick={() => setReceiptImage('')}
                    className="rounded-lg p-1 text-rose-500 hover:bg-rose-50 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <label className="flex h-[58px] items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50 text-xs font-semibold text-slate-600 hover:border-teal-400 hover:bg-teal-50/40 hover:text-teal-700 cursor-pointer transition">
                  <Camera className="w-4 h-4" />
                  Attach Receipt Photo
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
            <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs font-semibold text-rose-700">
              {submitError}
            </div>
          )}

          {/* Footer Buttons */}
          <div className="flex gap-2.5 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 rounded-xl border border-slate-200 py-3 text-sm font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="flex-1 rounded-xl bg-teal-600 py-3 text-sm font-bold text-white shadow-sm hover:bg-teal-700 cursor-pointer"
            >
              {isEditing ? 'Update Expense' : 'Save Expense'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
