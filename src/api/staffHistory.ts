import { supabase } from '../lib/supabase';

export type StaffVisit = { id: string; startsAt: string; clientName: string; services: string[]; price: number; noShow: boolean };

type Row = {
  id: string;
  starts_at: string;
  total_price: number;
  no_show_at: string | null;
  salon_clients: { full_name: string } | { full_name: string }[] | null;
  booking_services: { position: number; services: { name: string } | { name: string }[] | null }[] | null;
};
const one = <T,>(v: T | T[] | null): T | null => (Array.isArray(v) ? (v[0] ?? null) : v);

// Everything one hairdresser has done so far (confirmed visits whose time has passed), latest first.
export async function staffHistory(salonId: string, staffId: string): Promise<StaffVisit[]> {
  const { data, error } = await supabase
    .from('bookings')
    .select('id, starts_at, total_price, no_show_at, salon_clients(full_name), booking_services(position, services(name))')
    .eq('salon_id', salonId)
    .eq('staff_id', staffId)
    .eq('status', 'confirmed')
    .lt('starts_at', new Date().toISOString())
    .order('starts_at', { ascending: false })
    .limit(300);
  if (error) throw error;
  return ((data ?? []) as unknown as Row[]).map((r) => ({
    id: r.id,
    startsAt: new Date(r.starts_at).toISOString(),
    clientName: one(r.salon_clients)?.full_name ?? '',
    services: [...(r.booking_services ?? [])].sort((a, b) => a.position - b.position).map((l) => one(l.services)?.name ?? '').filter(Boolean),
    price: Number(r.total_price),
    noShow: !!r.no_show_at,
  }));
}
