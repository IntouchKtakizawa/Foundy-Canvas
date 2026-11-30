import type { ISODateString, ISODay } from '@/types/domain';

export const nowISO = (): ISODateString => new Date().toISOString();

/** Local calendar day (not UTC) so "due today" matches the user's wall clock. */
export function toISODay(date: Date): ISODay {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export const todayISODay = (): ISODay => toISODay(new Date());

const DAY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

export function isValidISODay(value: unknown): value is ISODay {
  if (typeof value !== 'string') return false;
  const m = DAY_RE.exec(value);
  if (!m) return false;
  const date = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return toISODay(date) === value;
}

export function parseISODay(day: ISODay): Date {
  const m = DAY_RE.exec(day);
  if (!m) return new Date(NaN);
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
}

/** Whole days from `from` to `to` (positive when `to` is later). */
export function daysBetween(from: ISODay, to: ISODay): number {
  const ms = parseISODay(to).getTime() - parseISODay(from).getTime();
  return Math.round(ms / 86_400_000);
}

export function addDays(day: ISODay, amount: number): ISODay {
  const d = parseISODay(day);
  d.setDate(d.getDate() + amount);
  return toISODay(d);
}

export type DateFormat = 'locale' | 'iso' | 'dmy' | 'mdy';

export function formatDay(day: ISODay, format: DateFormat = 'locale'): string {
  if (!isValidISODay(day)) return day;
  const [y, m, d] = day.split('-');
  switch (format) {
    case 'iso':
      return day;
    case 'dmy':
      return `${d}/${m}/${y}`;
    case 'mdy':
      return `${m}/${d}/${y}`;
    default:
      return parseISODay(day).toLocaleDateString(undefined, {
        day: 'numeric',
        month: 'short',
        year: parseISODay(day).getFullYear() === new Date().getFullYear() ? undefined : 'numeric',
      });
  }
}

/** Short human description relative to today: "Today", "Tomorrow", "3 days overdue", … */
export function describeDue(day: ISODay, today: ISODay = todayISODay()): string {
  const diff = daysBetween(today, day);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Tomorrow';
  if (diff === -1) return 'Yesterday';
  if (diff < 0) return `${-diff} days overdue`;
  if (diff < 7) return `In ${diff} days`;
  return formatDay(day);
}

export function formatRelativeTime(iso: ISODateString, now: Date = new Date()): string {
  const then = new Date(iso);
  const seconds = Math.round((now.getTime() - then.getTime()) / 1000);
  if (Number.isNaN(seconds)) return '';
  if (seconds < 45) return 'just now';
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.round(hours / 24);
  if (days < 7) return days === 1 ? 'yesterday' : `${days} days ago`;
  return then.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}
