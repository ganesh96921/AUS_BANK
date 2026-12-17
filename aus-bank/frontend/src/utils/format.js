import dayjs from 'dayjs';

/** Format a number as Indian Rupees, e.g. 245800 -> "₹2,45,800.00". */
export function formatINR(value, { decimals = 2, compact = false } = {}) {
  const num = Number(value || 0);
  if (compact) {
    if (Math.abs(num) >= 1_00_00_000) return `₹${(num / 1_00_00_000).toFixed(2)} Cr`;
    if (Math.abs(num) >= 1_00_000) return `₹${(num / 1_00_000).toFixed(2)} L`;
    if (Math.abs(num) >= 1_000) return `₹${(num / 1_000).toFixed(1)}K`;
  }
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(num);
}

/** Plain grouped number without the currency symbol. */
export function formatNumber(value, decimals = 0) {
  return new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(Number(value || 0));
}

/** 2026-12-07T10:15:00 -> "07 Dec 2026, 10:15 AM" */
export function formatDateTime(value) {
  if (!value) return '—';
  return dayjs(value).format('DD MMM YYYY, hh:mm A');
}

/** "07 Dec 2026" */
export function formatDate(value) {
  if (!value) return '—';
  return dayjs(value).format('DD MMM YYYY');
}

/** Mask all but the last 4 characters of an account/card number. */
export function maskAccount(accountNumber) {
  const str = String(accountNumber || '');
  if (str.length <= 4) return str;
  return `${'•'.repeat(Math.max(0, str.length - 4))}${str.slice(-4)}`;
}

/** Initials for avatars, e.g. "Rahul Sharma" -> "RS". */
export function initials(name) {
  return String(name || '')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('');
}

/** Human friendly relative time, e.g. "3 hours ago". */
export function timeAgo(value) {
  if (!value) return '—';
  const diffInSeconds = dayjs().diff(dayjs(value), 'second');
  if (diffInSeconds < 60) return 'just now';
  const units = [
    ['year', 31536000],
    ['month', 2592000],
    ['day', 86400],
    ['hour', 3600],
    ['minute', 60],
  ];
  for (const [unit, seconds] of units) {
    const amount = Math.floor(diffInSeconds / seconds);
    if (amount >= 1) return `${amount} ${unit}${amount > 1 ? 's' : ''} ago`;
  }
  return 'just now';
}
