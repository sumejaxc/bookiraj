import { TZDate } from '@date-fns/tz';

// Parses "YYYY-MM-DD HH:mm" as Europe/Sarajevo wall-clock time.
export function parseLocalDateTime(text: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})$/.exec(text.trim());
  if (!m) return null;
  const [y, mo, d, h, mi] = m.slice(1).map(Number);
  if (mo < 1 || mo > 12 || d < 1 || d > 31 || h > 23 || mi > 59) return null;
  const date = new TZDate(y, mo - 1, d, h, mi, 0, 'Europe/Sarajevo');
  return new Date(date.getTime());
}
