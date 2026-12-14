import type { Category } from '../../lib/categories';
import { dateParts, localDate, localTime } from '../../lib/time';

// Whether someone is working there at this moment, Sarajevo time.
export function isOpen(hours: { weekday: number; from: string; to: string }[] | undefined, now = new Date().toISOString()): boolean {
  const { weekday } = dateParts(localDate(now));
  const time = localTime(now);
  return (hours ?? []).some((h) => h.weekday === weekday && h.from <= time && time < h.to);
}

export const SORTS = ['recommended', 'nearest', 'rating', 'price'] as const;

// Hours of the day an appointment may start in, both ends included.
export type Hours = { from: number; to: number };

export type Search = {
  name: string;
  city?: string;
  date: string | null;
  hours: Hours | null;
  category: Category | null;
  sort: (typeof SORTS)[number];
  topOnly: boolean;
  mineOnly: boolean;
  openNow: boolean;
};

export const EMPTY_SEARCH: Search = {
  name: '', city: undefined, date: null, hours: null, category: null, sort: 'recommended', topOnly: false, mineOnly: false, openNow: false,
};

export const HOUR_CHOICES = [7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20];
export const PRESETS = { morning: { from: 7, to: 11 }, afternoon: { from: 12, to: 16 }, evening: { from: 17, to: 23 } } as const;

const two = (n: number) => String(n).padStart(2, '0');

export const hourTimes = (h: Hours | null): [string, string] =>
  h ? [`${two(h.from)}:00`, `${two(h.to)}:59`] : ['00:00', '23:59'];

export const hoursLabel = (h: Hours) => `${two(h.from)}:00–${two((h.to + 1) % 24)}:00`;

export const presetOf = (h: Hours | null) =>
  (Object.keys(PRESETS) as (keyof typeof PRESETS)[]).find((k) => PRESETS[k].from === h?.from && PRESETS[k].to === h?.to);

// First tap picks an hour, a second tap stretches to a range, a third starts over.
export function pickHour(current: Hours | null, hour: number): Hours | null {
  if (!current || current.from !== current.to) return { from: hour, to: hour };
  if (current.from === hour) return null;
  return { from: Math.min(current.from, hour), to: Math.max(current.from, hour) };
}
