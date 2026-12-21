import React from 'react';
import {
  Compass,
  Home,
  Heart,
  Layers,
  Utensils,
  Car,
  BedDouble,
  ShoppingCart,
  Zap,
  Ticket,
  Receipt,
  Landmark,
  Banknote,
  Smartphone,
  QrCode,
} from 'lucide-react';

export const GROUP_TYPES = [
  { id: 'trip', label: 'Trip', description: 'Getaways, road trips, holidays' },
  { id: 'roommates', label: 'Roommates', description: 'Apartments, boarding, utilities' },
  { id: 'couple', label: 'Couple', description: 'Shared outings and household' },
  { id: 'other', label: 'Other', description: 'Events, dinners, office' },
];

export const EXPENSE_CATEGORIES = [
  { id: 'food', label: 'Food & Dining', hex: '#f59e0b', badge: 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300' },
  { id: 'transport', label: 'Transport', hex: '#0ea5e9', badge: 'bg-sky-100 text-sky-800 dark:bg-sky-500/20 dark:text-sky-300' },
  { id: 'stay', label: 'Stay & Hotels', hex: '#6366f1', badge: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-500/20 dark:text-indigo-300' },
  { id: 'groceries', label: 'Groceries', hex: '#10b981', badge: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300' },
  { id: 'utilities', label: 'Rent & Utilities', hex: '#8b5cf6', badge: 'bg-violet-100 text-violet-800 dark:bg-violet-500/20 dark:text-violet-300' },
  { id: 'entertainment', label: 'Activities', hex: '#ec4899', badge: 'bg-pink-100 text-pink-800 dark:bg-pink-500/20 dark:text-pink-300' },
  { id: 'general', label: 'General', hex: '#64748b', badge: 'bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-300' },
];

export const SPLIT_MODES = [
  { id: 'equal', label: 'Equal', short: '=', hint: 'Split evenly' },
  { id: 'exact', label: 'Exact', short: 'Rs.', hint: 'Enter exact amounts' },
  { id: 'percentage', label: 'Percent', short: '%', hint: 'Must total 100%' },
  { id: 'shares', label: 'Shares', short: '1x', hint: 'Weight by shares' },
  { id: 'itemized', label: 'Items', short: 'List', hint: 'By item + tax' },
];

export const PAYMENT_METHODS = [
  { id: 'bank', label: 'Bank Transfer' },
  { id: 'cash', label: 'Cash' },
  { id: 'frimi', label: 'FriMi / Genie' },
  { id: 'lankaqr', label: 'LankaQR' },
];

export const RECURRING_TEMPLATES = [
  { label: 'Monthly Rent', category: 'utilities', dayOfMonth: 1 },
  { label: 'Electricity (CEB)', category: 'utilities', dayOfMonth: 15 },
  { label: 'Water Bill', category: 'utilities', dayOfMonth: 15 },
  { label: 'Internet / Wi-Fi', category: 'utilities', dayOfMonth: 20 },
  { label: 'Weekly Groceries', category: 'groceries', dayOfMonth: 1 },
];

export const AVATAR_COLORS = [
  'bg-teal-600',
  'bg-indigo-600',
  'bg-amber-600',
  'bg-rose-600',
  'bg-emerald-600',
  'bg-violet-600',
  'bg-sky-600',
  'bg-orange-600',
];

export function GroupTypeIcon({ type, className = 'w-5 h-5' }) {
  switch (type) {
    case 'trip':
      return <Compass className={className} />;
    case 'roommates':
      return <Home className={className} />;
    case 'couple':
      return <Heart className={className} />;
    default:
      return <Layers className={className} />;
  }
}

export function CategoryIcon({ category, className = 'w-4 h-4' }) {
  switch (category) {
    case 'food':
      return <Utensils className={className} />;
    case 'transport':
      return <Car className={className} />;
    case 'stay':
      return <BedDouble className={className} />;
    case 'groceries':
      return <ShoppingCart className={className} />;
    case 'utilities':
      return <Zap className={className} />;
    case 'entertainment':
      return <Ticket className={className} />;
    default:
      return <Receipt className={className} />;
  }
}

export function PaymentMethodIcon({ method, className = 'w-4 h-4' }) {
  switch (method) {
    case 'cash':
      return <Banknote className={className} />;
    case 'frimi':
      return <Smartphone className={className} />;
    case 'lankaqr':
      return <QrCode className={className} />;
    default:
      return <Landmark className={className} />;
  }
}

export function getCategoryMeta(categoryId) {
  return EXPENSE_CATEGORIES.find((c) => c.id === categoryId) || EXPENSE_CATEGORIES[EXPENSE_CATEGORIES.length - 1];
}

export function getGroupTypeMeta(typeId) {
  return GROUP_TYPES.find((t) => t.id === typeId) || GROUP_TYPES[3];
}

export function getPaymentMethodMeta(methodId) {
  return PAYMENT_METHODS.find((m) => m.id === methodId) || PAYMENT_METHODS[0];
}
