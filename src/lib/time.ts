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
