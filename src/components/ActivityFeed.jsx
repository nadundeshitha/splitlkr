import React from 'react';
import { Receipt, Handshake, Pencil, Trash2, Users, Clock } from 'lucide-react';
import { formatDateTime } from '../lib/currency.js';

export default function ActivityFeed({ activities }) {
  if (!activities.length) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-8 text-center">
        <Clock className="mx-auto w-7 h-7 text-slate-300" />
        <p className="mt-2 text-sm font-semibold text-slate-700">No activity yet</p>
        <p className="text-xs text-slate-500">
          Every added, edited, or settled expense will appear here.
        </p>
      </div>
    );
  }

  const getIcon = (type) => {
    switch (type) {
      case 'settlement_added':
        return { Icon: Handshake, bg: 'bg-emerald-100 text-emerald-700' };
      case 'expense_edited':
        return { Icon: Pencil, bg: 'bg-amber-100 text-amber-700' };
      case 'expense_deleted':
        return { Icon: Trash2, bg: 'bg-rose-100 text-rose-700' };
      case 'group_updated':
        return { Icon: Users, bg: 'bg-indigo-100 text-indigo-700' };
      default:
        return { Icon: Receipt, bg: 'bg-teal-100 text-teal-700' };
    }
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white divide-y divide-slate-100 overflow-hidden">
      {activities.map((item) => {
        const { Icon, bg } = getIcon(item.type);
        return (
          <div key={item.id} className="flex items-start gap-3 p-3.5">
            <div className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${bg}`}>
              <Icon className="w-4 h-4" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm text-slate-800 leading-snug">{item.text}</p>
              <p className="mt-0.5 text-[11px] text-slate-400">{formatDateTime(item.timestamp)}</p>
            </div>
          </div>
        );
      })}
    </div>
  );
}
