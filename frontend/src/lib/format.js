import dayjs from 'dayjs';

export const formatNumber = (n) => new Intl.NumberFormat('en-IN').format(n ?? 0);

export function formatCurrency(amount, currency = 'INR', { compact = false } = {}) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency,
    maximumFractionDigits: compact ? 1 : 2,
    minimumFractionDigits: compact ? 0 : 2,
    notation: compact ? 'compact' : 'standard',
  }).format(amount ?? 0);
}

export const formatDate = (d) => dayjs(d).format('DD MMM YYYY');
export const formatShortDate = (d) => dayjs(d).format('DD MMM');
export const formatTime = (d) => dayjs(d).format('hh:mm A');
export const formatDateTimeRange = (start, end) =>
  `${dayjs(start).format('DD MMM YYYY, hh:mm A')} to ${dayjs(end).format('hh:mm A')}`;

/** "+12%" / "-15%" / "New" / "0%" */
export function formatChange(pct) {
  if (pct === null || pct === undefined) return 'New';
  if (pct === 0) return '0%';
  return `${pct > 0 ? '+' : ''}${pct}%`;
}

export const titleCase = (s = '') =>
  s
    .toLowerCase()
    .split('_')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
