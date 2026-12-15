import { TZDate } from '@date-fns/tz';
import { addDays, format } from 'date-fns';

export const TIME_ZONE = 'Europe/Sarajevo';

const local = (iso: string | number | Date) => new TZDate(new Date(iso).getTime(), TIME_ZONE);

// Wall-clock time in Sarajevo, 'HH:mm'.
export const localTime = (iso: string) => format(local(iso), 'HH:mm');

// Calendar date in Sarajevo, 'YYYY-MM-DD'.
export const localDate = (iso: string) => format(local(iso), 'yyyy-MM-dd');

// Display date in Sarajevo, 'dd.MM.yyyy'.
export const localDateLabel = (iso: string) => format(local(iso), 'dd.MM.yyyy');

// Today's date in Sarajevo, 'YYYY-MM-DD'.
export const todayLocal = (now: Date = new Date()) => localDate(now.toISOString());

// The next `count` calendar dates ('YYYY-MM-DD') starting with `from`.
export function nextDates(from: string, count: number): string[] {
  const [y, m, d] = from.split('-').map(Number);
  const start = new Date(y, m - 1, d);
  return Array.from({ length: count }, (_, i) => format(addDays(start, i), 'yyyy-MM-dd'));
}

// ISO weekday (1 = Monday … 7 = Sunday) and 'dd.MM.' for a 'YYYY-MM-DD' date.
export function dateParts(date: string): { weekday: number; dayMonth: string } {
  const [y, m, d] = date.split('-').map(Number);
  const js = new Date(y, m - 1, d);
  return { weekday: ((js.getDay() + 6) % 7) + 1, dayMonth: format(js, 'dd.MM.') };
}

// The instant (ISO, UTC) of wall-clock `time` ('HH:mm') on `date` ('YYYY-MM-DD') in Sarajevo.
export function zonedIso(date: string, time: string): string {
  const [y, m, d] = date.split('-').map(Number);
  const [h, min] = time.split(':').map(Number);
  return new Date(new TZDate(y, m - 1, d, h, min, TIME_ZONE).getTime()).toISOString();
}

// `date` ('YYYY-MM-DD') moved by `days` calendar days.
export function shiftDate(date: string, days: number): string {
  const [y, m, d] = date.split('-').map(Number);
  return format(addDays(new Date(y, m - 1, d), days), 'yyyy-MM-dd');
}

// The Monday-to-Sunday week containing `date`.
// The same day a number of months on (or the last day of that month when it is shorter).
export function shiftMonth(date: string, months: number): string {
  const [y, m, d] = date.split('-').map(Number);
  const last = new Date(y, m - 1 + months + 1, 0);
  return format(new Date(last.getFullYear(), last.getMonth(), Math.min(d, last.getDate())), 'yyyy-MM-dd');
}

// Whole weeks (Monday first) that cover the month of the date, for a month grid.
export function monthWeeks(date: string): string[][] {
  const first = `${date.slice(0, 8)}01`;
  const lastDay = new Date(Number(date.slice(0, 4)), Number(date.slice(5, 7)), 0).getDate();
  const start = shiftDate(first, 1 - dateParts(first).weekday);
  const count = Math.ceil((dateParts(first).weekday - 1 + lastDay) / 7);
  return Array.from({ length: count }, (_, i) => nextDates(shiftDate(start, i * 7), 7));
}

export const weekOf = (date: string): string[] => nextDates(shiftDate(date, 1 - dateParts(date).weekday), 7);

// 'HH:mm' ↔ minutes since midnight.
export const toMinutes = (hm: string) => {
  const [h, m] = hm.split(':').map(Number);
  return h * 60 + m;
};
export const fromMinutes = (n: number) =>
  `${String(Math.floor(n / 60)).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}`;
