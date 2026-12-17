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
  // 0 = any; otherwise the lowest average rating.
  minRating: number;
  // Up to this price for the cheapest service, in KM; null = any.
  maxPrice: number | null;
  // Within this many km of the phone; null = any.
  maxKm: number | null;
  offersOnly: boolean;
  weekendOnly: boolean;
  mineOnly: boolean;
  openNow: boolean;
};

export const EMPTY_SEARCH: Search = {
  name: '', city: undefined, date: null, hours: null, category: null, sort: 'recommended',
  minRating: 0, maxPrice: null, maxKm: null, offersOnly: false, weekendOnly: false, mineOnly: false, openNow: false,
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

export const RATINGS = [4, 4.5] as const;
export const PRICES = [20, 30, 50] as const;
export const DISTANCES = [2, 5, 10] as const;

// How many of the filters in the Filters sheet are on (the quick "open now" chip is counted apart).
export const filterCount = (s: Search) =>
  Number(s.minRating > 0) + Number(s.maxPrice !== null) + Number(s.maxKm !== null) + Number(s.offersOnly) + Number(s.weekendOnly) + Number(s.mineOnly);

export const clearFilters = (): Partial<Search> => ({ minRating: 0, maxPrice: null, maxKm: null, offersOnly: false, weekendOnly: false, mineOnly: false });

type Candidate = {
  name: string;
  address: string | null;
  rating?: number | null;
  fromPrice?: number | null;
  hours?: { weekday: number; from: string; to: string }[];
  serviceNames?: string[];
  hasOffers?: boolean;
};

// The name box matches the salon, its street or any of its services.
export const matchesText = (x: Candidate, needle: string) =>
  !needle || [x.name, x.address ?? '', ...(x.serviceNames ?? [])].some((v) => v.toLocaleLowerCase().includes(needle));

// The sheet's filters. `km` is how far the salon is, or null when the phone's place is not known (then distance is not applied).
export function passesFilters(x: Candidate, s: Search, km: number | null, liked: boolean): boolean {
  return (
    (!s.minRating || (x.rating ?? 0) >= s.minRating) &&
    (s.maxPrice === null || (x.fromPrice != null && x.fromPrice <= s.maxPrice)) &&
    (s.maxKm === null || km === null || km <= s.maxKm) &&
    (!s.offersOnly || !!x.hasOffers) &&
    (!s.weekendOnly || (x.hours ?? []).some((h) => h.weekday >= 6)) &&
    (!s.mineOnly || liked)
  );
}
