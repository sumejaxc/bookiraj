import { supabase } from '../lib/supabase';
import { shiftDate, zonedIso } from '../lib/time';

export type Reason = 'vacation' | 'sick' | 'break' | 'other';
export const REASONS: Reason[] = ['vacation', 'sick', 'break', 'other'];

export type TimeOff = { id: string; staffId: string; from: string; to: string; reason: Reason; note: string | null };

// '["2027-01-04 08:00:00+00","2027-01-04 12:00:00+00")' as two ISO times.
export function parsePeriod(period: string): { from: string; to: string } | null {
  const ends = period.match(/\d{4}-\d{2}-\d{2}[ T][\d:.]+(Z|[+-]\d{2}(:?\d{2})?)?/g);
  if (!ends || ends.length < 2) return null;
  const [from, to] = ends.map((x) => x.replace(' ', 'T').replace(/([+-]\d{2})$/, '$1:00'));
  return { from, to };
}

type Row = { id: string; staff_id: string; period: unknown; reason: string; note: string | null };
const toTimeOff = (r: Row): TimeOff[] => {
  const p = parsePeriod(String(r.period));
  return p ? [{ id: r.id, staffId: r.staff_id, ...p, reason: (REASONS as string[]).includes(r.reason) ? (r.reason as Reason) : 'other', note: r.note }] : [];
};

// What is still ahead (or going on) for one hairdresser.
export async function listTimeOff(staffId: string): Promise<TimeOff[]> {
  const { data, error } = await supabase.from('time_off').select('id, staff_id, period, reason, note').eq('staff_id', staffId).order('period');
  if (error) throw error;
  const now = Date.now();
  return (data as Row[]).flatMap(toTimeOff).filter((o) => Date.parse(o.to) > now);
}

// Everyone's time off that touches a day (Sarajevo date), for the calendar.
export async function dayTimeOff(salonId: string, date: string): Promise<TimeOff[]> {
  const start = zonedIso(date, '00:00');
  const end = zonedIso(shiftDate(date, 1), '00:00');
  const { data, error } = await supabase
    .from('time_off')
    .select('id, staff_id, period, reason, note, staff!inner(salon_id)')
    .eq('staff.salon_id', salonId)
    .overlaps('period', `[${start},${end})`);
  if (error) throw error;
  return (data as unknown as Row[]).flatMap(toTimeOff);
}

export async function addTimeOff(input: { staffId: string; from: string; to: string; reason: Reason; note?: string }): Promise<void> {
  const { error } = await supabase.from('time_off').insert({
    staff_id: input.staffId,
    period: `[${input.from},${input.to})`,
    reason: input.reason,
    note: input.note?.trim() || null,
  });
  if (error) throw error;
}

export async function removeTimeOff(id: string): Promise<void> {
  const { error } = await supabase.from('time_off').delete().eq('id', id);
  if (error) throw error;
}
