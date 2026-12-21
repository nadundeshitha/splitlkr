import React from 'react';
import { Receipt, Handshake, Pencil, Trash2, Users, Clock } from 'lucide-react';
import { formatDateTime } from '../lib/currency.js';

export default function ActivityFeed({ activities }) {
  if (!activities.length) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center">
        <Clock className="mx-auto w-7 h-7 text-slate-300 dark:text-slate-600" />
        <p className="mt-2 text-sm font-semibold text-slate-700 dark:text-slate-200">
          No activity yet
        </p>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Added, edited, and settled expenses will appear here.
        </p>
      </div>
    );
  }

  const getIcon = (type) => {
    switch (type) {
      case 'settlement_added':
        return {
          Icon: Handshake,
          bg: 'bg-emerald-100 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-400',
        };
      case 'expense_edited':
        return {
          Icon: Pencil,
          bg: 'bg-amber-100 dark:bg-amber-500/15 text-amber-700 dark:text-amber-400',
        };
      case 'expense_deleted':
        return {
          Icon: Trash2,
          bg: 'bg-rose-100 dark:bg-rose-500/15 text-rose-700 dark:text-rose-400',
        };
      case 'group_updated':
        return {
          Icon: Users,
          bg: 'bg-indigo-100 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-400',
        };
      default:
        return {
          Icon: Receipt,
          bg: 'bg-teal-100 dark:bg-teal-500/15 text-teal-700 dark:text-teal-400',
        };
    }
  };

  return (
    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden">
      {activities.map((item) => {
        const { Icon, bg } = getIcon(item.type);
        return (
          <div key={item.id} className="flex items-start gap-3 p-3.5">
            <div className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${bg}`}>
              <Icon className="w-4 h-4" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm text-slate-800 dark:text-slate-200 leading-snug">{item.text}</p>
              <p className="mt-0.5 text-[11px] text-slate-400">{formatDateTime(item.timestamp)}</p>
            </div>
          </div>
        );
      })}
    </div>
  );
}
