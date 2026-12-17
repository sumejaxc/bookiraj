import { bookingAvatarUrls } from './avatar';
import { supabase } from '../lib/supabase';
import { shiftDate, zonedIso } from '../lib/time';

export type CalendarBooking = {
  id: string;
  staffId: string;
  clientName: string;
  clientPhone: string;
  services: string[];
  serviceIds: string[];
  // Each service's own colour on the calendar, in the same order (empty: not chosen).
  serviceColors?: (string | null)[];
  startsAt: string;
  endsAt: string;
  // When the hairdresser is busy (the gaps between are waiting time).
  busy: { start: string; end: string }[];
  source: 'app' | 'manual';
  status: 'confirmed' | 'cancelled';
  note?: string | null;
  photos?: string[];
  // The client did not come (marked by the salon).
  noShow?: boolean;
  // Each service at the price it had when booked, and what the visit comes to.
  lines?: { name: string; price: number }[];
  total?: number;
  clientId?: string;
  // The client's own picture, when they have set one.
  clientPhotoUrl?: string;
  // Which of this client's appointments here this is: 1 for a new client.
  visit?: number;
};

export type Visit = { startsAt: string; price: number; services: string[]; staffName: string };

const SELECT =
  'id, staff_id, salon_client_id, starts_at, ends_at, note, photos, no_show_at, source, status, total_price, salon_clients(full_name, phone), booking_services(position, service_id, price, services(name, color)), booking_busy(period)';

type Row = {
  id: string;
  staff_id: string;
  salon_client_id?: string;
  starts_at: string;
  ends_at: string;
  note?: string | null;
  photos?: string[] | null;
  no_show_at?: string | null;
  source: string;
  status: string;
  total_price?: number | null;
  salon_clients: { full_name: string; phone: string } | null;
  booking_services: { position: number; service_id: string; price?: number | null; services: { name: string; color?: string | null } | null }[] | null;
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
    serviceColors: lines.map((l) => one(l.services)?.color ?? null),
    startsAt: toIso(r.starts_at),
    endsAt: toIso(r.ends_at),
    busy: (r.booking_busy ?? []).map((b) => parseRange(b.period)).sort((a, b) => Date.parse(a.start) - Date.parse(b.start)),
    source: r.source === 'app' ? 'app' : 'manual',
    status: r.status === 'cancelled' ? 'cancelled' : 'confirmed',
    note: r.note,
    photos: r.photos ?? [],
    noShow: !!r.no_show_at,
    lines: lines.map((l) => ({ name: one(l.services)?.name ?? '', price: Number(l.price ?? 0) })),
    total: r.total_price == null ? undefined : Number(r.total_price),
    clientId: r.salon_client_id,
  };
}

// Bookings of a salon starting on a Sarajevo date ('YYYY-MM-DD'). Members only (RLS).
// The pictures are a nicety: without them the calendar still shows.
async function withAvatars(list: CalendarBooking[]): Promise<CalendarBooking[]> {
  try {
    const urls = await bookingAvatarUrls(list.filter((b) => b.source === 'app').map((b) => b.id));
    return list.map((b) => (urls.has(b.id) ? { ...b, clientPhotoUrl: urls.get(b.id) } : b));
  } catch {
    return list;
  }
}

export async function dayBookings(salonId: string, date: string): Promise<CalendarBooking[]> {
  const { data, error } = await supabase
    .from('bookings')
    .select(SELECT)
    .eq('salon_id', salonId)
    .gte('starts_at', zonedIso(date, '00:00'))
    .lt('starts_at', zonedIso(shiftDate(date, 1), '00:00'))
    .order('starts_at');
  if (error) throw error;
  const day = await withAvatars(((data ?? []) as unknown as Row[]).map(toCalendarBooking));
  const ids = [...new Set(day.flatMap((b) => (b.clientId ? [b.clientId] : [])))];
  if (!ids.length) return day;
  const history = await supabase
    .from('bookings')
    .select('salon_client_id, starts_at')
    .eq('salon_id', salonId)
    .in('salon_client_id', ids)
    .eq('status', 'confirmed')
    .lt('starts_at', zonedIso(shiftDate(date, 1), '00:00'))
    .order('starts_at', { ascending: false });
  // Without the history the day still shows, just without visit numbers.
  if (history.error) return day;
  return numberVisits(day, (history.data ?? []).map((h) => ({ clientId: h.salon_client_id, startsAt: toIso(h.starts_at) })));
}

export function numberVisits(day: CalendarBooking[], history: { clientId: string; startsAt: string }[]): CalendarBooking[] {
  return day.map((b) =>
    b.status === 'cancelled' || !b.clientId
      ? b
      : { ...b, visit: 1 + history.filter((h) => h.clientId === b.clientId && Date.parse(h.startsAt) < Date.parse(b.startsAt)).length },
  );
}

// How many appointments this client had here before `startsAt`, and the latest.
export async function earlierVisits(salonId: string, clientId: string, startsAt: string): Promise<{ total: number; last: Visit[] }> {
  const { data, count, error } = await supabase
    .from('bookings')
    .select('starts_at, total_price, staff(display_name), booking_services(position, services(name))', { count: 'exact' })
    .eq('salon_id', salonId)
    .eq('salon_client_id', clientId)
    .eq('status', 'confirmed')
    .lt('starts_at', startsAt)
    .order('starts_at', { ascending: false })
    .limit(3);
  if (error) throw error;
  type Past = {
    starts_at: string;
    total_price: number;
    staff: { display_name: string } | null;
    booking_services: { position: number; services: { name: string } | null }[] | null;
  };
  const last = ((data ?? []) as unknown as Past[]).map((r) => ({
    startsAt: toIso(r.starts_at),
    price: Number(r.total_price),
    staffName: one(r.staff)?.display_name ?? '',
    services: [...(r.booking_services ?? [])].sort((a, b) => a.position - b.position).map((l) => one(l.services)?.name ?? ''),
  }));
  return { total: count ?? last.length, last };
}

export async function calendarBooking(id: string): Promise<CalendarBooking> {
  const { data, error } = await supabase.from('bookings').select(SELECT).eq('id', id).single();
  if (error) throw error;
  return (await withAvatars([toCalendarBooking(data as unknown as Row)]))[0];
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

// Mark that the client did not come, or take the mark back.
export async function setNoShow(id: string, noShow: boolean): Promise<void> {
  const { error } = await supabase.rpc('set_no_show', { p_booking_id: id, p_no_show: noShow });
  if (error) throw error;
}

// When each hairdresser of the salon works, by ISO weekday (1 = Monday).
export async function workingHours(salonId: string): Promise<{ staffId: string; weekday: number; from: string; to: string }[]> {
  const { data, error } = await supabase
    .from('working_hours')
    .select('staff_id, weekday, start_time, end_time, staff!inner(salon_id)')
    .eq('staff.salon_id', salonId);
  if (error) throw error;
  return (data ?? []).map((r) => ({ staffId: r.staff_id, weekday: r.weekday, from: r.start_time.slice(0, 5), to: r.end_time.slice(0, 5) }));
}
