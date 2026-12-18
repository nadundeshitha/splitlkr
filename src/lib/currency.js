/**
 * Currency & Precision Helpers (LKR-first)
 *
 * Why cents? JavaScript floating-point math can produce 0.1 + 0.2 = 0.30000000000000004.
 * Converting rupees -> integer cents for calculations guarantees every split adds up
 * to the exact rupee and cent!
 */

export function toCents(amount) {
  const num = Number(amount);
  if (!Number.isFinite(num)) return 0;
  return Math.round(num * 100);
}

export function fromCents(cents) {
  return Math.round(cents) / 100;
}

/**
 * Format an amount in Sri Lankan Rupees, e.g.:
 * formatLKR(12450) -> "Rs. 12,450.00"
 * formatLKR(12450, { compactDecimals: true }) -> "Rs. 12,450"
 */
export function formatLKR(amount, options = {}) {
  const { showSign = false, compactDecimals = false } = options;
  const num = Number(amount) || 0;
  const isNegative = num < -0.004;
  const abs = Math.abs(num);

  const hasFraction = Math.round(abs * 100) % 100 !== 0;
  const minFrac = compactDecimals && !hasFraction ? 0 : 2;

  const formatted = new Intl.NumberFormat('en-LK', {
    minimumFractionDigits: minFrac,
    maximumFractionDigits: 2,
  }).format(abs);

  const prefix = isNegative ? '-Rs. ' : showSign && num > 0.004 ? '+Rs. ' : 'Rs. ';
  return `${prefix}${formatted}`;
}

export function formatShortDate(isoString) {
  if (!isoString) return '';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('en-LK', {
    day: 'numeric',
    month: 'short',
    year: date.getFullYear() === new Date().getFullYear() ? undefined : 'numeric',
  });
}

export function formatDateTime(isoString) {
  if (!isoString) return '';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString('en-LK', {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  });
}
