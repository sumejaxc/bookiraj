import type { Slot } from '../features/booking/slotGrid';
import { supabase } from '../lib/supabase';

export type { Slot };

export type MyBooking = {
  id: string;
  salonId: string;
  salonName: string;
  salonPhone: string | null;
  staffId: string;
  staffName: string;
  serviceIds: string[];
  services: string[];
  startsAt: string;
  status: 'confirmed' | 'cancelled';
  canCancel: boolean;
  reviewed?: boolean;
  endsAt?: string;
  note?: string | null;
};

export async function getAvailableSlots(a: {
  salonId: string;
  serviceIds: string[];
  date: string; // YYYY-MM-DD, Europe/Sarajevo
  staffId?: string;
}): Promise<Slot[]> {
  // p_now is never sent: the server's clock decides what is too soon.
  const { data, error } = await supabase.rpc('get_available_slots', {
    p_salon_id: a.salonId,
    p_service_ids: a.serviceIds,
    p_date: a.date,
    ...(a.staffId ? { p_staff_id: a.staffId } : {}),
  });
  if (error) throw error;
  return (data ?? []).map((r) => ({ staffId: r.staff_id, startsAt: r.starts_at }));
}

export async function getFreeDays(a: {
  salonId: string;
  serviceIds: string[];
  from: string;
  days: number;
  staffId?: string;
}): Promise<{ day: string; free: number }[]> {
  const { data, error } = await supabase.rpc('get_free_days', {
    p_salon_id: a.salonId,
    p_service_ids: a.serviceIds,
    p_from: a.from,
    p_days: a.days,
    p_staff_id: a.staffId,
  });
  if (error) throw error;
  return data;
}

export async function createBooking(a: {
  salonId: string;
  staffId: string;
  serviceIds: string[];
  startsAt: string;
}): Promise<string> {
  const { data, error } = await supabase.rpc('create_booking', {
    p_salon_id: a.salonId,
    p_staff_id: a.staffId,
    p_service_ids: a.serviceIds,
    p_starts_at: a.startsAt,
  });
  if (error) throw error;
  return data;
}

export async function createPackageBooking(a: { packageId: string; staffId: string; startsAt: string }): Promise<string> {
  const { data, error } = await supabase.rpc('create_package_booking', {
    p_package_id: a.packageId,
    p_staff_id: a.staffId,
    p_starts_at: a.startsAt,
  });
  if (error) throw error;
  return data;
}

export async function setBookingNote(bookingId: string, note: string): Promise<void> {
  const { error } = await supabase.rpc('set_booking_note', { p_booking_id: bookingId, p_note: note });
  if (error) throw error;
}

export async function cancelBooking(id: string): Promise<void> {
  const { error } = await supabase.rpc('cancel_booking', { p_booking_id: id });
  if (error) throw error;
}

type Row = {
  id: string;
  salon_id: string;
  staff_id: string;
  reviews?: { id: string } | { id: string }[] | null;
  starts_at: string;
  ends_at?: string;
  note?: string | null;
  status: string;
  salons: { name: string; phone: string | null; cancel_cutoff_minutes: number } | null;
  staff: { display_name: string } | null;
  booking_services: { position: number; service_id: string; services: { name: string } | null }[] | null;
};

const one = <T,>(v: T | T[] | null): T | null => (Array.isArray(v) ? (v[0] ?? null) : v);

export function toMyBooking(r: Row, now: number = Date.now()): MyBooking {
  const salon = one(r.salons);
  const staff = one(r.staff);
  const lines = [...(r.booking_services ?? [])].sort((a, b) => a.position - b.position);
  const status = r.status === 'cancelled' ? 'cancelled' : 'confirmed';
  const cutoffMs = (salon?.cancel_cutoff_minutes ?? 0) * 60_000;
  return {
    id: r.id,
    salonId: r.salon_id,
    salonName: salon?.name ?? '',
    salonPhone: salon?.phone ?? null,
    staffId: r.staff_id,
    staffName: staff?.display_name ?? '',
    serviceIds: lines.map((l) => l.service_id),
    services: lines.map((l) => one(l.services)?.name ?? ''),
    startsAt: r.starts_at,
    status,
    reviewed: !!one(r.reviews ?? null),
    endsAt: r.ends_at,
    note: r.note,
    canCancel: status === 'confirmed' && now <= Date.parse(r.starts_at) - cutoffMs,
  };
}

// The signed-in client's own bookings (a salon member also sees their salon's
// bookings through RLS, so filter by client explicitly).
export async function myBookings(): Promise<MyBooking[]> {
  const { data: auth } = await supabase.auth.getSession();
  const uid = auth.session?.user.id;
  if (!uid) return [];
  const { data, error } = await supabase
    .from('bookings')
    .select(
      'id, salon_id, staff_id, starts_at, ends_at, note, status, salons(name, phone, cancel_cutoff_minutes), staff(display_name), booking_services(position, service_id, services(name)), reviews(id)',
    )
    .eq('client_user_id', uid)
    .order('starts_at', { ascending: true });
  if (error) throw error;
  const now = Date.now();
  return ((data ?? []) as unknown as Row[]).map((r) => toMyBooking(r, now));
}

export async function createReview(
  bookingId: string,
  rating: number,
  comment: string,
  staffRating: number,
  staffComment: string,
): Promise<void> {
  const { error } = await supabase.rpc('create_review', {
    p_booking_id: bookingId,
    p_rating: rating,
    p_comment: comment,
    p_staff_rating: staffRating,
    p_staff_comment: staffComment,
  });
  if (error) throw error;
}
