import { supabase } from '../lib/supabase';
import { shiftDate, shiftMonth, todayLocal, weekOf, zonedIso } from '../lib/time';

export type Period = 'week' | 'month' | 'quarter';

export type Totals = { bookings: number; income: number; cancelled: number; newClients: number };
export type Stats = {
  current: Totals;
  previous: Totals;
  // Bookings per weekday of the current period, Monday first.
  byWeekday: number[];
  byStaff: { id: string; name: string; bookings: number; income: number }[];
};

type Row = { staff_id: string; staff_name: string; weekday: number; bookings: number; income: number; cancelled: number };

// The current period and the one before it, as local midnights ('from' inclusive, 'to' exclusive).
export function periodRanges(period: Period, today: string = todayLocal()): { from: string; to: string; prevFrom: string; prevTo: string } {
  let start: string;
  let end: string;
  let prevStart: string;
  if (period === 'week') {
    start = weekOf(today)[0];
    end = shiftDate(start, 7);
    prevStart = shiftDate(start, -7);
  } else {
    const first = `${today.slice(0, 8)}01`;
    const months = period === 'month' ? 1 : 3;
    start = period === 'month' ? first : shiftMonth(first, -2);
    end = shiftMonth(first, 1);
    prevStart = shiftMonth(start, -months);
  }
  const at = (d: string) => zonedIso(d, '00:00');
  return { from: at(start), to: at(end), prevFrom: at(prevStart), prevTo: at(start) };
}

export function totalsOf(rows: Row[], newClients: number): Totals {
  return {
    bookings: rows.reduce((n, r) => n + r.bookings, 0),
    income: rows.reduce((n, r) => n + Number(r.income), 0),
    cancelled: rows.reduce((n, r) => n + r.cancelled, 0),
    newClients,
  };
}

// Percent change from before to now; null when there was nothing before to compare with.
export function changePct(now: number, before: number): number | null {
  if (before <= 0) return null;
  return Math.round(((now - before) / before) * 100);
}

export async function getStats(salonId: string, period: Period): Promise<Stats> {
  const r = periodRanges(period);
  const [cur, prev, curNew, prevNew] = await Promise.all([
    supabase.rpc('salon_stats', { p_salon_id: salonId, p_from: r.from, p_to: r.to }),
    supabase.rpc('salon_stats', { p_salon_id: salonId, p_from: r.prevFrom, p_to: r.prevTo }),
    supabase.rpc('salon_new_clients', { p_salon_id: salonId, p_from: r.from, p_to: r.to }),
    supabase.rpc('salon_new_clients', { p_salon_id: salonId, p_from: r.prevFrom, p_to: r.prevTo }),
  ]);
  for (const x of [cur, prev, curNew, prevNew]) if (x.error) throw x.error;
  const rows = (cur.data ?? []) as Row[];

  const byWeekday = [0, 0, 0, 0, 0, 0, 0];
  const staff = new Map<string, { id: string; name: string; bookings: number; income: number }>();
  for (const row of rows) {
    byWeekday[row.weekday - 1] += row.bookings;
    const e = staff.get(row.staff_id) ?? { id: row.staff_id, name: row.staff_name, bookings: 0, income: 0 };
    e.bookings += row.bookings;
    e.income += Number(row.income);
    staff.set(row.staff_id, e);
  }
  return {
    current: totalsOf(rows, curNew.data ?? 0),
    previous: totalsOf((prev.data ?? []) as Row[], prevNew.data ?? 0),
    byWeekday,
    byStaff: [...staff.values()].sort((a, b) => b.income - a.income || b.bookings - a.bookings),
  };
}
