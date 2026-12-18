import React, { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Pencil,
  Trash2,
  FileText,
  Image as ImageIcon,
  Handshake,
} from 'lucide-react';
import { formatLKR, formatShortDate } from '../lib/currency.js';
import { getCategoryMeta, getPaymentMethodMeta } from '../data/constants.js';

export default function ExpenseCard({ expense, members, onEdit, onDelete }) {
  const [expanded, setExpanded] = useState(false);

  const memberMap = Object.fromEntries(members.map((m) => [m.id, m]));
  const category = getCategoryMeta(expense.category);
  const payers = Object.entries(expense.paidBy || {}).filter(([, amt]) => amt > 0);
  const splits = Object.entries(expense.splits || {}).filter(([, amt]) => amt > 0);

  const payerLabel =
    payers.length === 1
      ? `${memberMap[payers[0][0]]?.name || 'Someone'} paid`
      : `${payers.length} people paid`;

  const me = members.find((m) => m.isMe) || members[0];
  const myPaid = me ? Number(expense.paidBy?.[me.id] || 0) : 0;
  const myOwed = me ? Number(expense.splits?.[me.id] || 0) : 0;
  const myNet = myPaid - myOwed;

  if (expense.isSettlement) {
    const fromId = payers[0]?.[0];
    const toId = splits[0]?.[0];
    const method = getPaymentMethodMeta(expense.paymentMethod);

    return (
      <div className="rounded-2xl border border-emerald-200/80 bg-emerald-50/50 p-3.5 transition">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
              <Handshake className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-slate-900 truncate">
                <span className="text-emerald-800">{memberMap[fromId]?.name || 'Member'}</span> paid{' '}
                <span className="text-emerald-800">{memberMap[toId]?.name || 'Member'}</span>
              </p>
              <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                <span>{formatShortDate(expense.date)}</span>
                <span>•</span>
                <span>
                  {method.emoji} {method.label}
                </span>
                {expense.notes && (
                  <>
                    <span>•</span>
                    <span className="truncate max-w-[180px]">{expense.notes}</span>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="text-sm font-bold text-emerald-700 tabular-nums">
              {formatLKR(expense.amount, { compactDecimals: true })}
            </span>
            <button
              onClick={() => onDelete(expense.id)}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-100 hover:text-rose-600 cursor-pointer"
              title="Delete settlement"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-slate-200/90 bg-white shadow-xs overflow-hidden transition hover:border-slate-300">
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        className="w-full p-3.5 text-left flex items-center justify-between gap-3 cursor-pointer"
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-xl">
            {category.emoji}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <h4 className="truncate text-sm font-bold text-slate-900">{expense.description}</h4>
              {expense.receiptImage && (
                <ImageIcon className="w-3.5 h-3.5 text-teal-600 shrink-0" title="Has receipt photo" />
              )}
              {expense.notes && (
                <FileText className="w-3.5 h-3.5 text-slate-400 shrink-0" title="Has notes" />
              )}
            </div>
            <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
              <span>{formatShortDate(expense.date)}</span>
              <span>•</span>
              <span>
                {payerLabel}{' '}
                <strong className="font-semibold text-slate-700 tabular-nums">
                  {formatLKR(expense.amount, { compactDecimals: true })}
                </strong>
              </span>
              <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-slate-600">
                {expense.splitType}
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="text-right">
            {myNet > 0.01 ? (
              <>
                <p className="text-[10px] font-medium text-emerald-600">you lent</p>
                <p className="text-sm font-bold text-emerald-700 tabular-nums">
                  {formatLKR(myNet, { compactDecimals: true })}
                </p>
              </>
            ) : myNet < -0.01 ? (
              <>
                <p className="text-[10px] font-medium text-rose-600">you owe</p>
                <p className="text-sm font-bold text-rose-600 tabular-nums">
                  {formatLKR(Math.abs(myNet), { compactDecimals: true })}
                </p>
              </>
            ) : (
              <p className="text-xs font-medium text-slate-400">not involved</p>
            )}
          </div>
          {expanded ? (
            <ChevronUp className="w-4 h-4 text-slate-400" />
          ) : (
            <ChevronDown className="w-4 h-4 text-slate-400" />
          )}
        </div>
      </button>

      {expanded && (
        <div className="border-t border-slate-100 bg-slate-50/70 px-4 py-3.5 space-y-3 text-xs">
          {/* Paid By & Split Breakdown */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="rounded-xl bg-white p-3 border border-slate-200/70">
              <p className="font-bold uppercase tracking-wider text-[10px] text-slate-400 mb-1.5">
                Paid By
              </p>
              <div className="space-y-1">
                {payers.map(([id, amt]) => (
                  <div key={id} className="flex justify-between text-slate-700">
                    <span>{memberMap[id]?.name || id}</span>
                    <span className="font-semibold tabular-nums">{formatLKR(amt)}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-xl bg-white p-3 border border-slate-200/70">
              <p className="font-bold uppercase tracking-wider text-[10px] text-slate-400 mb-1.5">
                Split Breakdown ({expense.splitType})
              </p>
              <div className="space-y-1">
                {splits.map(([id, amt]) => (
                  <div key={id} className="flex justify-between text-slate-700">
                    <span>{memberMap[id]?.name || id}</span>
                    <span className="font-semibold tabular-nums">{formatLKR(amt)}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Itemized Receipt Lines if applicable */}
          {expense.splitType === 'itemized' && expense.items?.length > 0 && (
            <div className="rounded-xl bg-white p-3 border border-slate-200/70">
              <p className="font-bold uppercase tracking-wider text-[10px] text-slate-400 mb-2">
                Itemized Bill Lines
              </p>
              <div className="space-y-1.5">
                {expense.items.map((item) => (
                  <div key={item.id} className="flex items-start justify-between gap-2">
                    <div>
                      <span className="font-medium text-slate-800">{item.name}</span>
                      <p className="text-[11px] text-slate-500">
                        Shared by:{' '}
                        {(item.assignedTo || [])
                          .map((id) => memberMap[id]?.name?.split(' ')[0] || id)
                          .join(', ')}
                      </p>
                    </div>
                    <span className="font-semibold tabular-nums text-slate-700 shrink-0">
                      {formatLKR(item.amount)}
                    </span>
                  </div>
                ))}
                {(expense.serviceChargePercent > 0 || expense.taxPercent > 0) && (
                  <div className="pt-1.5 mt-1.5 border-t border-slate-100 flex flex-wrap gap-3 text-[11px] text-teal-700 font-medium">
                    {expense.serviceChargePercent > 0 && (
                      <span>+ {expense.serviceChargePercent}% Service Charge</span>
                    )}
                    {expense.taxPercent > 0 && <span>+ {expense.taxPercent}% Tax / VAT</span>}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Notes */}
          {expense.notes && (
            <div className="rounded-xl bg-amber-50/70 border border-amber-200/70 px-3 py-2 text-amber-900">
              <span className="font-semibold">Note:</span> {expense.notes}
            </div>
          )}

          {/* Attached Receipt Photo */}
          {expense.receiptImage && (
            <div className="rounded-xl bg-white p-2 border border-slate-200">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1.5 px-1">
                Attached Bill Photo
              </p>
              <img
                src={expense.receiptImage}
                alt="Attached receipt"
                className="max-h-56 w-auto rounded-lg object-contain border border-slate-100"
              />
            </div>
          )}

          {/* Actions */}
          <div className="flex justify-end gap-2 pt-1">
            <button
              onClick={() => onEdit(expense)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
            >
              <Pencil className="w-3.5 h-3.5" />
              Edit
            </button>
            <button
              onClick={() => onDelete(expense.id)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 font-semibold text-rose-700 hover:bg-rose-100 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Delete
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
