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
  photos?: string[];
  total?: number;
  // Each service at the price it had when booked.
  lines?: { name: string; price: number }[];
  packageName?: string | null;
  staffPhotoUrl?: string | null;
  staffActive?: boolean;
  salonAddress?: string | null;
  salonCity?: string | null;
  salonPhotoUrl?: string | null;
  latitude?: number | null;
  longitude?: number | null;
};

export async function getAvailableSlots(a: {
  salonId: string;
  serviceIds: string[];
  date: string; // YYYY-MM-DD, Europe/Sarajevo
  staffId?: string;
  // The caller's appointment being moved: its own time counts as free.
  moving?: string;
}): Promise<Slot[]> {
  // p_now is never sent: the server's clock decides what is too soon.
  const { data, error } = await supabase.rpc('get_available_slots', {
    p_salon_id: a.salonId,
    p_service_ids: a.serviceIds,
    p_date: a.date,
    ...(a.staffId ? { p_staff_id: a.staffId } : {}),
    ...(a.moving ? { p_ignore_booking: a.moving } : {}),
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

const MAX_PHOTOS = 3;

function fileId(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = Math.floor(Math.random() * 16);
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

// Uploads the photos to the client's own private folder and attaches them to the booking.
export async function attachBookingPhotos(bookingId: string, userId: string, uris: string[]): Promise<void> {
  const paths: string[] = [];
  for (const uri of uris.slice(0, MAX_PHOTOS)) {
    const path = `${userId}/${fileId()}.jpg`;
    const body = await (await fetch(uri)).arrayBuffer();
    const { error } = await supabase.storage.from('booking-photos').upload(path, body, { contentType: 'image/jpeg', upsert: false });
    if (error) throw error;
    paths.push(path);
  }
  const { error } = await supabase.rpc('set_booking_photos', { p_booking_id: bookingId, p_paths: paths });
  if (error) throw error;
}

// The photos are private, so each is shown through a link that expires.
export async function bookingPhotoUrls(paths: string[]): Promise<string[]> {
  if (!paths.length) return [];
  const { data, error } = await supabase.storage.from('booking-photos').createSignedUrls(paths, 3600);
  if (error) throw error;
  return (data ?? []).flatMap((d) => (d.signedUrl ? [d.signedUrl] : []));
}

export async function setBookingNote(bookingId: string, note: string): Promise<void> {
  const { error } = await supabase.rpc('set_booking_note', { p_booking_id: bookingId, p_note: note });
  if (error) throw error;
}

export async function moveMyBooking(id: string, startsAt: string): Promise<void> {
  const { error } = await supabase.rpc('client_move_booking', { p_booking_id: id, p_starts_at: startsAt });
  if (error) throw error;
}

export type Waiting = { id: string; salonId: string; salonName: string; staffId: string | null; serviceIds: string[]; day: string };

export async function myWaitlist(): Promise<Waiting[]> {
  const { data, error } = await supabase.from('waitlist').select('id, salon_id, staff_id, service_ids, day, salons(name)').order('day');
  if (error) throw error;
  type Row = { id: string; salon_id: string; staff_id: string | null; service_ids: string[]; day: string; salons: { name: string } | null };
  return ((data ?? []) as unknown as Row[]).map((r) => ({
    id: r.id, salonId: r.salon_id, salonName: r.salons?.name ?? '', staffId: r.staff_id, serviceIds: r.service_ids, day: r.day,
  }));
}

export async function joinWaitlist(a: { salonId: string; staffId?: string; serviceIds: string[]; day: string }): Promise<void> {
  const { error } = await supabase.from('waitlist').insert({ salon_id: a.salonId, staff_id: a.staffId ?? null, service_ids: a.serviceIds, day: a.day });
  // Already waiting for that day is as good as done.
  if (error && error.code !== '23505') throw error;
}

export async function leaveWaitlist(id: string): Promise<void> {
  const { error } = await supabase.from('waitlist').delete().eq('id', id);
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
  photos?: string[] | null;
  status: string;
  total_price?: number;
  packages?: { name: string } | null;
  salons: {
    name: string;
    phone: string | null;
    cancel_cutoff_minutes: number;
    address?: string | null;
    city?: string | null;
    latitude?: number | null;
    longitude?: number | null;
    salon_photos?: { path: string; position: number }[] | null;
  } | null;
  staff: { display_name: string; photo_path?: string | null; active?: boolean } | null;
  booking_services: { position: number; service_id: string; price?: number; services: { name: string } | null }[] | null;
};

const publicUrl = (path: string) => supabase.storage.from('salon-photos').getPublicUrl(path).data.publicUrl;

const one = <T,>(v: T | T[] | null): T | null => (Array.isArray(v) ? (v[0] ?? null) : v);

export function toMyBooking(r: Row, now: number = Date.now()): MyBooking {
  const salon = one(r.salons);
  const staff = one(r.staff);
  const lines = [...(r.booking_services ?? [])].sort((a, b) => a.position - b.position);
  const status = r.status === 'cancelled' ? 'cancelled' : 'confirmed';
  const cutoffMs = (salon?.cancel_cutoff_minutes ?? 0) * 60_000;
  const cover = [...(salon?.salon_photos ?? [])].sort((a, b) => a.position - b.position)[0];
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
    photos: r.photos ?? [],
    total: r.total_price == null ? undefined : Number(r.total_price),
    lines: lines.map((l) => ({ name: one(l.services)?.name ?? '', price: Number(l.price ?? 0) })),
    packageName: one(r.packages ?? null)?.name ?? null,
    staffPhotoUrl: staff?.photo_path ? publicUrl(staff.photo_path) : null,
    staffActive: staff?.active,
    salonAddress: salon?.address,
    salonCity: salon?.city,
    salonPhotoUrl: cover ? publicUrl(cover.path) : null,
    latitude: salon?.latitude,
    longitude: salon?.longitude,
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
      'id, salon_id, staff_id, starts_at, ends_at, note, photos, status, total_price, packages(name), salons(name, phone, cancel_cutoff_minutes, address, city, latitude, longitude, salon_photos(path, position)), staff(display_name, photo_path, active), booking_services(position, service_id, price, services(name)), reviews(id)',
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
