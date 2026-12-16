import { format, isValid, parseISO } from 'date-fns';
import { getStoredUiPreferences } from './preferences';

export function toDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function toMonthKey(date: Date = new Date()): string {
  return toDateKey(date).slice(0, 7);
}

export function formatDisplayDate(
  input: string | Date | null | undefined,
  pattern?: string,
): string {
  if (!input) return '—';
  const d = typeof input === 'string' ? parseISO(input) : input;
  if (!isValid(d)) return '—';
  const resolvedPattern = pattern || getStoredUiPreferences().dateFormat || 'EEE, d MMM yyyy';
  return format(d, resolvedPattern);
}

export function formatTimeShort(input: string | Date | null | undefined): string {
  if (!input) return '';
  const d = typeof input === 'string' ? parseISO(input) : input;
  if (!isValid(d)) return '';
  const timeFormat = getStoredUiPreferences().timeFormat;
  return format(d, timeFormat === '24h' ? 'HH:mm' : 'h:mm a');
}

export function getGreeting(date: Date = new Date()): string {
  const hour = date.getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}
