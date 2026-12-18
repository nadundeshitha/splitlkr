export const GROUP_TYPES = [
  { id: 'trip', label: 'Trip', emoji: '🏔️', description: 'Weekend getaways, road trips, holidays' },
  { id: 'roommates', label: 'Roommates', emoji: '🏠', description: 'Boarding, apartments, utility bills' },
  { id: 'couple', label: 'Couple', emoji: '💑', description: 'Shared outings and household costs' },
  { id: 'other', label: 'Other', emoji: '✨', description: 'Events, dinners, office lunches' },
];

export const EXPENSE_CATEGORIES = [
  { id: 'food', label: 'Food & Dining', emoji: '🍛', color: 'bg-amber-100 text-amber-800' },
  { id: 'transport', label: 'Transport & Fuel', emoji: '🚐', color: 'bg-sky-100 text-sky-800' },
  { id: 'stay', label: 'Stay & Hotels', emoji: '🏨', color: 'bg-indigo-100 text-indigo-800' },
  { id: 'groceries', label: 'Groceries', emoji: '🛒', color: 'bg-emerald-100 text-emerald-800' },
  { id: 'utilities', label: 'Rent & Utilities', emoji: '⚡', color: 'bg-purple-100 text-purple-800' },
  { id: 'entertainment', label: 'Tickets & Fun', emoji: '🎟️', color: 'bg-pink-100 text-pink-800' },
  { id: 'general', label: 'General', emoji: '🧾', color: 'bg-slate-100 text-slate-700' },
];

export const SPLIT_MODES = [
  { id: 'equal', label: 'Equal', short: '=', hint: 'Split evenly' },
  { id: 'exact', label: 'Exact Rs.', short: 'Rs.', hint: 'Enter exact amounts' },
  { id: 'percentage', label: 'Percent', short: '%', hint: 'Must total 100%' },
  { id: 'shares', label: 'Shares', short: '1x', hint: 'Weight by shares' },
  { id: 'itemized', label: 'Itemized', short: '🧾', hint: 'By dish + SC/Tax' },
];

export const PAYMENT_METHODS = [
  { id: 'bank', label: 'Bank Transfer', emoji: '🏦' },
  { id: 'cash', label: 'Cash', emoji: '💵' },
  { id: 'frimi', label: 'FriMi / Genie', emoji: '📱' },
  { id: 'lankaqr', label: 'LankaQR', emoji: '🔳' },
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

export function getCategoryMeta(categoryId) {
  return EXPENSE_CATEGORIES.find((c) => c.id === categoryId) || EXPENSE_CATEGORIES[EXPENSE_CATEGORIES.length - 1];
}

export function getGroupTypeMeta(typeId) {
  return GROUP_TYPES.find((t) => t.id === typeId) || GROUP_TYPES[3];
}

export function getPaymentMethodMeta(methodId) {
  return PAYMENT_METHODS.find((m) => m.id === methodId) || PAYMENT_METHODS[0];
}
