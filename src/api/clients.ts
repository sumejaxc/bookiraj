import { supabase } from '../lib/supabase';
import { bookingAvatarUrls } from './avatar';

export type ClientSummary = {
  id: string;
  name: string;
  phone: string;
  hasApp: boolean;
  visits: number;
  spent: number;
  lastVisit: string | null;
  nextVisit: string | null;
  cancelled: number;
};

export type ClientVisit = { id: string; startsAt: string; status: string; noShow: boolean; price: number; services: string[]; staffName: string };

const iso = (v: string | null) => (v ? new Date(v).toISOString() : null);

// Everyone who has booked at this salon, newest visit first; clients with a booking coming up come first.
export async function listClients(salonId: string): Promise<ClientSummary[]> {
  const { data, error } = await supabase.rpc('client_list', { p_salon_id: salonId });
  if (error) throw error;
  return sortClients((data ?? []).map((r) => ({
    id: r.id,
    name: r.full_name,
    phone: r.phone,
    hasApp: r.has_app,
    visits: r.visits,
    spent: Number(r.spent),
    lastVisit: iso(r.last_visit),
    nextVisit: iso(r.next_visit),
    cancelled: r.cancelled,
  })));
}

export function sortClients(list: ClientSummary[]): ClientSummary[] {
  return [...list].sort((a, b) => {
    // Upcoming first (soonest), then by the latest visit, then by name.
    if (!!a.nextVisit !== !!b.nextVisit) return a.nextVisit ? -1 : 1;
    if (a.nextVisit && b.nextVisit) return a.nextVisit.localeCompare(b.nextVisit);
    if (a.lastVisit !== b.lastVisit) return (b.lastVisit ?? '').localeCompare(a.lastVisit ?? '');
    return a.name.localeCompare(b.name);
  });
}

// Matches the name or the digits of the phone number.
export function matchClient(c: ClientSummary, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const digits = q.replace(/\D/g, '');
  return c.name.toLowerCase().includes(q) || (digits.length > 0 && c.phone.replace(/\D/g, '').includes(digits));
}

type Row = {
  id: string;
  starts_at: string;
  status: string;
  no_show_at?: string | null;
  total_price: number;
  staff: { display_name: string } | { display_name: string }[] | null;
  booking_services: { position: number; services: { name: string } | { name: string }[] | null }[] | null;
};
const one = <T,>(v: T | T[] | null): T | null => (Array.isArray(v) ? (v[0] ?? null) : v);

export async function clientHistory(salonId: string, clientId: string): Promise<{ name: string; phone: string; since: string; photoUrl: string | null; notes: string | null; visits: ClientVisit[] }> {
  const [client, bookings] = await Promise.all([
    supabase.from('salon_clients').select('full_name, phone, created_at, notes').eq('id', clientId).eq('salon_id', salonId).single(),
    supabase
      .from('bookings')
      .select('id, starts_at, status, no_show_at, total_price, staff(display_name), booking_services(position, services(name))')
      .eq('salon_id', salonId)
      .eq('salon_client_id', clientId)
      .order('starts_at', { ascending: false })
      .limit(300),
  ]);
  if (client.error) throw client.error;
  if (bookings.error) throw bookings.error;
  const visits = ((bookings.data ?? []) as unknown as Row[]).map((r) => ({
    id: r.id,
    startsAt: new Date(r.starts_at).toISOString(),
    status: r.status,
    noShow: !!r.no_show_at,
    price: Number(r.total_price),
    staffName: one(r.staff)?.display_name ?? '',
    services: [...(r.booking_services ?? [])].sort((a, b) => a.position - b.position).map((l) => one(l.services)?.name ?? '').filter(Boolean),
  }));
  // The client's own picture, if they have one and booked through the app.
  let photoUrl: string | null = null;
  try {
    const urls = await bookingAvatarUrls(visits.slice(0, 20).map((v) => v.id));
    photoUrl = visits.map((v) => urls.get(v.id)).find(Boolean) ?? null;
  } catch {
    photoUrl = null;
  }
  return { name: client.data.full_name, phone: client.data.phone, since: new Date(client.data.created_at).toISOString(), photoUrl, notes: client.data.notes, visits };
}

// The salon's private notes on a client; only members of the salon can read or change them.
export async function saveClientNotes(salonId: string, clientId: string, notes: string): Promise<void> {
  const { error } = await supabase.from('salon_clients').update({ notes: notes.trim() || null }).eq('id', clientId).eq('salon_id', salonId);
  if (error) throw error;
}
