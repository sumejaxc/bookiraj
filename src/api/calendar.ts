import { supabase } from '../lib/supabase';
import { shiftDate, zonedIso } from '../lib/time';

export type CalendarBooking = {
  id: string;
  staffId: string;
  clientName: string;
  clientPhone: string;
  services: string[];
  serviceIds: string[];
  startsAt: string;
  endsAt: string;
  // When the hairdresser is busy (the gaps between are waiting time).
  busy: { start: string; end: string }[];
  source: 'app' | 'manual';
  status: 'confirmed' | 'cancelled';
  note?: string | null;
};

const SELECT =
  'id, staff_id, starts_at, ends_at, note, source, status, salon_clients(full_name, phone), booking_services(position, service_id, services(name)), booking_busy(period)';

type Row = {
  id: string;
  staff_id: string;
  starts_at: string;
  ends_at: string;
  note?: string | null;
  source: string;
  status: string;
  salon_clients: { full_name: string; phone: string } | null;
  booking_services: { position: number; service_id: string; services: { name: string } | null }[] | null;
  booking_busy: { period: string }[] | null;
};

const one = <T,>(v: T | T[] | null): T | null => (Array.isArray(v) ? (v[0] ?? null) : v);

// A Postgres timestamptz as text ('2027-03-01 09:00:00+00') → ISO UTC.
function toIso(ts: string): string {
  const m = /^(\d{4}-\d\d-\d\d)[ T](\d\d:\d\d(?::\d\d(?:\.\d+)?)?)(Z|[+-]\d\d)(?::?(\d\d))?$/.exec(ts.trim());
  if (!m) return new Date(ts).toISOString();
  const offset = m[3] === 'Z' ? 'Z' : `${m[3]}:${m[4] ?? '00'}`;
  return new Date(`${m[1]}T${m[2]}${offset}`).toISOString();
}

// A tstzrange as text ('["…","…")') → its bounds.
export function parseRange(r: string): { start: string; end: string } {
  const [lo, hi] = r.slice(1, -1).split(',').map((x) => x.replace(/"/g, ''));
  return { start: toIso(lo), end: toIso(hi) };
}

export function toCalendarBooking(r: Row): CalendarBooking {
  const client = one(r.salon_clients);
  const lines = [...(r.booking_services ?? [])].sort((a, b) => a.position - b.position);
  return {
    id: r.id,
    staffId: r.staff_id,
    clientName: client?.full_name ?? '',
    clientPhone: client?.phone ?? '',
    services: lines.map((l) => one(l.services)?.name ?? ''),
    serviceIds: lines.map((l) => l.service_id),
    startsAt: toIso(r.starts_at),
    endsAt: toIso(r.ends_at),
    busy: (r.booking_busy ?? []).map((b) => parseRange(b.period)).sort((a, b) => Date.parse(a.start) - Date.parse(b.start)),
    source: r.source === 'app' ? 'app' : 'manual',
    status: r.status === 'cancelled' ? 'cancelled' : 'confirmed',
    note: r.note,
  };
}

// Bookings of a salon starting on a Sarajevo date ('YYYY-MM-DD'). Members only (RLS).
export async function dayBookings(salonId: string, date: string): Promise<CalendarBooking[]> {
  const { data, error } = await supabase
    .from('bookings')
    .select(SELECT)
    .eq('salon_id', salonId)
    .gte('starts_at', zonedIso(date, '00:00'))
    .lt('starts_at', zonedIso(shiftDate(date, 1), '00:00'))
    .order('starts_at');
  if (error) throw error;
  return ((data ?? []) as unknown as Row[]).map(toCalendarBooking);
}

export async function calendarBooking(id: string): Promise<CalendarBooking> {
  const { data, error } = await supabase.from('bookings').select(SELECT).eq('id', id).single();
  if (error) throw error;
  return toCalendarBooking(data as unknown as Row);
}

export async function createManualBooking(a: {
  salonId: string;
  staffId: string;
  serviceIds: string[];
  startsAt: string;
  clientName: string;
  clientPhone: string;
}): Promise<string> {
  const { data, error } = await supabase.rpc('create_manual_booking', {
    p_salon_id: a.salonId,
    p_staff_id: a.staffId,
    p_service_ids: a.serviceIds,
    p_starts_at: a.startsAt,
    p_client_name: a.clientName,
    p_client_phone: a.clientPhone,
  });
  if (error) throw error;
  return data;
}

export async function moveBooking(id: string, staffId: string, startsAt: string): Promise<void> {
  const { error } = await supabase.rpc('move_booking', {
    p_booking_id: id,
    p_staff_id: staffId,
    p_starts_at: startsAt,
  });
  if (error) throw error;
}
