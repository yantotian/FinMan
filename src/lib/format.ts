export const CURRENCIES = [
  { code: 'PHP', label: 'PHP · Philippine Peso' },
  { code: 'USD', label: 'USD · US Dollar' },
  { code: 'EUR', label: 'EUR · Euro' },
  { code: 'GBP', label: 'GBP · British Pound' },
  { code: 'JPY', label: 'JPY · Japanese Yen' },
  { code: 'SGD', label: 'SGD · Singapore Dollar' },
  { code: 'AUD', label: 'AUD · Australian Dollar' },
  { code: 'CAD', label: 'CAD · Canadian Dollar' },
  { code: 'HKD', label: 'HKD · Hong Kong Dollar' },
  { code: 'CNY', label: 'CNY · Chinese Yuan' },
  { code: 'INR', label: 'INR · Indian Rupee' },
  { code: 'AED', label: 'AED · UAE Dirham' },
] as const;

export const DEFAULT_CURRENCY = 'PHP';

function safeCurrency(currency: string): string {
  return CURRENCIES.some((c) => c.code === currency) ? currency : DEFAULT_CURRENCY;
}

export function formatCurrency(
  value: number | null | undefined,
  currency: string = DEFAULT_CURRENCY,
  options: { compact?: boolean; decimals?: boolean } = {},
): string {
  const amount = Number(value ?? 0);
  const code = safeCurrency(currency);
  const fractionDigits = options.decimals === false ? 0 : 2;

  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: code,
      notation: options.compact ? 'compact' : 'standard',
      minimumFractionDigits: options.compact ? 0 : fractionDigits,
      maximumFractionDigits: options.compact ? 1 : fractionDigits,
    }).format(amount);
  } catch {
    return `${code} ${amount.toFixed(fractionDigits)}`;
  }
}

export function formatNumber(value: number | null | undefined, decimals = 2): string {
  return new Intl.NumberFormat('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(Number(value ?? 0));
}

export function formatPercent(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '-';
  const sign = value > 0 ? '+' : '';
  return `${sign}${value.toFixed(2)}%`;
}

export function formatSignedCurrency(
  value: number | null | undefined,
  currency: string = DEFAULT_CURRENCY,
): string {
  const amount = Number(value ?? 0);
  const sign = amount > 0 ? '+' : amount < 0 ? '-' : '';
  return `${sign}${formatCurrency(Math.abs(amount), currency)}`;
}

/** First day of the month, as an ISO date string (YYYY-MM-01). */
export function monthKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = `${date.getMonth() + 1}`.padStart(2, '0');
  return `${year}-${month}-01`;
}

export function monthKeyFromParts(year: number, monthIndex: number): string {
  return `${year}-${`${monthIndex + 1}`.padStart(2, '0')}-01`;
}

export function parseMonthKey(period: string): { year: number; monthIndex: number } {
  const [year, month] = period.split('-');
  return { year: Number(year), monthIndex: Number(month) - 1 };
}

export function formatMonth(period: string): string {
  const { year, monthIndex } = parseMonthKey(period);
  return new Date(year, monthIndex, 1).toLocaleDateString('en-US', {
    month: 'short',
    year: 'numeric',
  });
}

export function formatMonthLong(period: string): string {
  const { year, monthIndex } = parseMonthKey(period);
  return new Date(year, monthIndex, 1).toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });
}

export function shiftMonth(period: string, delta: number): string {
  const { year, monthIndex } = parseMonthKey(period);
  return monthKeyFromParts(year, monthIndex + delta);
}

export function formatDate(value: string | null | undefined): string {
  if (!value) return '-';
  const date = new Date(`${value.slice(0, 10)}T00:00:00`);
  if (Number.isNaN(date.getTime())) return '-';
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export function todayISO(): string {
  const now = new Date();
  const month = `${now.getMonth() + 1}`.padStart(2, '0');
  const day = `${now.getDate()}`.padStart(2, '0');
  return `${now.getFullYear()}-${month}-${day}`;
}

export function daysUntil(value: string | null | undefined): number | null {
  if (!value) return null;
  const target = new Date(`${value.slice(0, 10)}T00:00:00`);
  if (Number.isNaN(target.getTime())) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.round((target.getTime() - today.getTime()) / 86_400_000);
}

export function relativeDueLabel(value: string | null | undefined): string {
  const days = daysUntil(value);
  if (days === null) return '-';
  if (days === 0) return 'Due today';
  if (days === 1) return 'Due tomorrow';
  if (days > 1) return `Due in ${days} days`;
  if (days === -1) return '1 day overdue';
  return `${Math.abs(days)} days overdue`;
}
