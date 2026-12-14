import { supabase } from '../lib/supabase';

export type SalonSummary = {
  id: string;
  name: string;
  city: string | null;
  address: string | null;
  coverPhotoUrl: string | null;
  latitude?: number | null;
  longitude?: number | null;
  rating?: number | null;
  reviewCount?: number;
};

export type SalonDetail = SalonSummary & {
  description: string | null;
  phone: string | null;
  bookingHorizonDays: number;
  reviews?: { id: string; author: string; staffName: string | null; rating: number; comment: string | null; createdAt: string }[];
  photos: string[];
  staff: { id: string; name: string; photoUrl: string | null; serviceIds: string[] }[];
  services: { id: string; name: string; price: number; minutes: number }[];
};

const publicUrl = (path: string) => supabase.storage.from('salon-photos').getPublicUrl(path).data.publicUrl;

type PhotoRow = { path: string; position: number };
const sortedPaths = (rows: PhotoRow[] | null) =>
  [...(rows ?? [])].sort((a, b) => a.position - b.position).map((r) => r.path);

const summarise = (rows: { rating: number }[]) => ({
  rating: rows.length ? rows.reduce((n, r) => n + r.rating, 0) / rows.length : null,
  reviewCount: rows.length,
});

export async function listCities(): Promise<string[]> {
  const { data, error } = await supabase.from('salons').select('city').not('city', 'is', null);
  if (error) throw error;
  // Owners type the city by hand, so "sarajevo" and "Sarajevo " are one city.
  const cities = new Map<string, string>();
  for (const row of data ?? []) {
    const name = (row.city as string).trim();
    if (name) cities.set(name.toLocaleLowerCase(), name.charAt(0).toLocaleUpperCase() + name.slice(1));
  }
  return [...cities.values()].sort((a, b) => a.localeCompare(b));
}

export async function listSalons(city?: string): Promise<SalonSummary[]> {
  let q = supabase.from('salons').select('id, name, city, address, latitude, longitude, salon_photos(path, position), reviews(rating)');
  if (city) q = q.ilike('city', `${city}%`);
  const { data, error } = await q.order('name');
  if (error) throw error;
  return (data ?? []).map((s) => {
    const first = sortedPaths(s.salon_photos as PhotoRow[] | null)[0];
    return {
      id: s.id,
      name: s.name,
      city: s.city,
      address: s.address,
      latitude: s.latitude,
      longitude: s.longitude,
      ...summarise((s.reviews ?? []) as { rating: number }[]),
      coverPhotoUrl: first ? publicUrl(first) : null,
    };
  });
}

export async function getSalon(id: string): Promise<SalonDetail> {
  const [salon, staff, services, reviews] = await Promise.all([
    supabase
      .from('salons')
      .select('id, name, city, address, description, phone, booking_horizon_days, salon_photos(path, position)')
      .eq('id', id)
      .single(),
    supabase
      .from('staff')
      .select('id, display_name, photo_path, staff_services(service_id)')
      .eq('salon_id', id)
      .eq('active', true)
      .order('display_name'),
    supabase
      .from('services')
      .select('id, name, price, work_minutes, wait_minutes, finish_minutes')
      .eq('salon_id', id)
      .eq('active', true)
      .order('name'),
    supabase
      .from('reviews')
      .select('id, author_name, staff_name, rating, comment, created_at')
      .eq('salon_id', id)
      .order('created_at', { ascending: false }),
  ]);
  if (salon.error) throw salon.error;
  if (staff.error) throw staff.error;
  if (services.error) throw services.error;
  if (reviews.error) throw reviews.error;
  const photos = sortedPaths(salon.data.salon_photos as PhotoRow[] | null).map(publicUrl);
  const activeServiceIds = new Set((services.data ?? []).map((s) => s.id));
  return {
    id: salon.data.id,
    name: salon.data.name,
    city: salon.data.city,
    address: salon.data.address,
    description: salon.data.description,
    phone: salon.data.phone,
    bookingHorizonDays: salon.data.booking_horizon_days,
    coverPhotoUrl: photos[0] ?? null,
    photos,
    ...summarise(reviews.data ?? []),
    reviews: (reviews.data ?? []).map((r) => ({
      id: r.id, author: r.author_name, staffName: r.staff_name, rating: r.rating, comment: r.comment, createdAt: r.created_at,
    })),
    staff: (staff.data ?? []).map((m) => ({
      id: m.id,
      name: m.display_name,
      photoUrl: m.photo_path ? publicUrl(m.photo_path) : null,
      serviceIds: ((m.staff_services ?? []) as { service_id: string }[])
        .map((r) => r.service_id)
        .filter((sid) => activeServiceIds.has(sid)),
    })),
    services: (services.data ?? []).map((s) => ({
      id: s.id,
      name: s.name,
      price: Number(s.price),
      minutes: s.work_minutes + s.wait_minutes + s.finish_minutes,
    })),
  };
}
