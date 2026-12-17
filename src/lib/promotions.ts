// The words that describe when a promotion is on, shared by the client's offer card and the salon's list.
import type { TFunction } from 'i18next';

import type { Promotion } from '../api/promotions';
import { localDateLabel } from './time';

type T = TFunction;

const DAYS = [1, 2, 3, 4, 5, 6, 7];

// "Mon–Wed", "Sat, Sun", "every day" for no restriction.
export function weekdaysText(days: number[] | null, t: T): string {
  if (!days || days.length === 0 || days.length === 7) return t('promotions.everyDay');
  const sorted = [...days].sort((a, b) => a - b);
  const short = (n: number) => t(`booking.weekdayShort${n}`);
  const isRun = sorted.length >= 3 && sorted.every((d, i) => i === 0 || d === sorted[i - 1] + 1);
  return isRun ? `${short(sorted[0])}–${short(sorted[sorted.length - 1])}` : sorted.map(short).join(', ');
}

export const isDay = (n: number) => DAYS.includes(n);

// "Mon–Fri, 09:00–12:00, until 31.12.2026"
export function whenText(p: Promotion, t: T): string {
  const parts = [weekdaysText(p.weekdays, t)];
  if (p.fromTime && p.toTime) parts.push(`${p.fromTime}–${p.toTime}`);
  parts.push(t('promotions.until', { date: localDateLabel(`${p.endsOn}T12:00:00+01:00`) }));
  return parts.join(', ');
}

// Whether the promotion is running today (not only coming up).
export function runsNow(p: Promotion, today: string): boolean {
  return p.startsOn <= today && p.endsOn >= today;
}
