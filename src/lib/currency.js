/**
 * Currency, Quick Calculator & Multi-Currency Helpers (LKR-first)
 */

export const SUPPORTED_CURRENCIES = [
  { code: 'LKR', symbol: 'Rs.', name: 'Sri Lankan Rupee', defaultRateToLKR: 1 },
  { code: 'USD', symbol: '$', name: 'US Dollar', defaultRateToLKR: 295 },
  { code: 'EUR', symbol: '€', name: 'Euro', defaultRateToLKR: 320 },
  { code: 'GBP', symbol: '£', name: 'British Pound', defaultRateToLKR: 375 },
  { code: 'THB', symbol: '฿', name: 'Thai Baht', defaultRateToLKR: 8.6 },
  { code: 'INR', symbol: '₹', name: 'Indian Rupee', defaultRateToLKR: 3.5 },
  { code: 'MYR', symbol: 'RM', name: 'Malaysian Ringgit', defaultRateToLKR: 66 },
  { code: 'SGD', symbol: 'S$', name: 'Singapore Dollar', defaultRateToLKR: 220 },
  { code: 'AUD', symbol: 'A$', name: 'Australian Dollar', defaultRateToLKR: 190 },
  { code: 'AED', symbol: 'AED', name: 'UAE Dirham', defaultRateToLKR: 80 },
];

export function getCurrencyMeta(code) {
  return SUPPORTED_CURRENCIES.find((c) => c.code === code) || SUPPORTED_CURRENCIES[0];
}

export function toCents(amount) {
  const num = Number(amount);
  if (!Number.isFinite(num)) return 0;
  return Math.round(num * 100);
}

export function fromCents(cents) {
  return Math.round(cents) / 100;
}

/**
 * Safely evaluate simple arithmetic in amount inputs (e.g., "2500 + 850", "1200 * 3 - 200")
 * without using eval()! Supports +, -, *, /, parentheses, and decimals.
 */
export function evaluateAmountExpression(input) {
  const raw = String(input ?? '').trim().replace(/,/g, '');
  if (!raw) return null;

  // Fast path: plain number
  if (/^-?\d+(\.\d+)?$/.test(raw)) {
    const num = Number(raw);
    return Number.isFinite(num) ? Math.round(num * 100) / 100 : null;
  }

  // Only allow digits, decimal points, whitespace, and basic operators
  if (!/^[\d\s.+\-*/()]+$/.test(raw)) return null;

  try {
    const tokens = raw.match(/\d+(\.\d+)?|[+\-*/()]/g);
    if (!tokens || tokens.length === 0) return null;

    let pos = 0;
    const peek = () => tokens[pos];
    const consume = () => tokens[pos++];

    const parseExpr = () => {
      let left = parseTerm();
      while (peek() === '+' || peek() === '-') {
        const op = consume();
        const right = parseTerm();
        left = op === '+' ? left + right : left - right;
      }
      return left;
    };

    const parseTerm = () => {
      let left = parseFactor();
      while (peek() === '*' || peek() === '/') {
        const op = consume();
        const right = parseFactor();
        if (op === '/' && right === 0) throw new Error('Division by zero');
        left = op === '*' ? left * right : left / right;
      }
      return left;
    };

    const parseFactor = () => {
      if (peek() === '(') {
        consume();
        const val = parseExpr();
        if (consume() !== ')') throw new Error('Mismatched parenthesis');
        return val;
      }
      if (peek() === '-') {
        consume();
        return -parseFactor();
      }
      const tok = consume();
      const num = Number(tok);
      if (!Number.isFinite(num)) throw new Error('Invalid token');
      return num;
    };

    const val = parseExpr();
    if (pos !== tokens.length || !Number.isFinite(val)) return null;
    return Math.round(val * 100) / 100;
  } catch {
    return null;
  }
}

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
