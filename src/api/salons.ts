import { supabase } from '../lib/supabase';
import { todayLocal } from '../lib/time';
export type SalonSummary = {
  hours?: { weekday: number; from: string; to: string }[];
  id: string;
  name: string;
  city: string | null;
  address: string | null;
  coverPhotoUrl: string | null;
  latitude?: number | null;
  longitude?: number | null;
  rating?: number | null;
  categories?: string[];
  fromPrice?: number | null;
  reviewCount?: number;
  // Names of its services, so searching "manikir" finds the salons that offer it.
  serviceNames?: string[];
  // Whether an offer is running now or coming up.
  hasOffers?: boolean;
};

export type Package = {
  id: string;
  name: string;
  description: string | null;
  price: number;
  serviceIds: string[];
};

export type Deal = {
  id: string;
  name: string;
  price: number;
  // What the services cost apart, and so what the package saves.
  worth: number;
  saving: number;
  services: string[];
  salonId: string;
  salonName: string;
  city: string | null;
};

export type SalonDetail = SalonSummary & {
  packages?: Package[];
  description: string | null;
  phone: string | null;
  bookingHorizonDays: number;
  // 'worker': each worker may charge their own price. Otherwise one price for everyone.
  priceMode?: 'salon' | 'worker';
  reviews?: {
    id: string;
    author: string;
    staffName: string | null;
    rating: number;
    comment: string | null;
    createdAt: string;
    staffId?: string | null;
    staffRating?: number | null;
    staffComment?: string | null;
  }[];
  photos: string[];
  // `prices`: what this worker charges where it differs from the service's own price.
  staff: { id: string; name: string; photoUrl: string | null; serviceIds: string[]; rating?: number | null; weekdays?: number[]; prices?: Record<string, number> }[];
  // `price` is the service's own price; `fromPrice` the lowest any worker charges, and `varies` says they differ.
  services: { id: string; name: string; price: number; minutes: number; category: string | null; featured: boolean; fromPrice?: number; varies?: boolean }[];
};

const publicUrl = (path: string) => supabase.storage.from('salon-photos').getPublicUrl(path).data.publicUrl;

type PhotoRow = { path: string; position: number };
const sortedPaths = (rows: PhotoRow[] | null) =>
  [...(rows ?? [])].sort((a, b) => a.position - b.position).map((r) => r.path);

const summarise = (rows: { rating: number }[]) => ({
  rating: rows.length ? rows.reduce((n, r) => n + r.rating, 0) / rows.length : null,
  reviewCount: rows.length,
});

const cheapest = (rows: { price: number; active: boolean }[]) => {
  const prices = rows.filter((r) => r.active).map((r) => Number(r.price));
  return prices.length ? Math.min(...prices) : null;
};

export async function freeSalons(date: string, from: string, to: string): Promise<string[]> {
  const { data, error } = await supabase.rpc('salons_with_free_time', { p_date: date, p_from: from, p_to: to });
  if (error) throw error;
  return data ?? [];
}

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

// Packages of every salon that cost less than their services apart, best saving first.
export async function listDeals(): Promise<Deal[]> {
  const { data, error } = await supabase
    .from('packages')
    .select('id, name, price, salon_id, salons(name, city), package_services(position, services(name, price, active))')
    .eq('active', true);
  if (error) throw error;
  type Row = {
    id: string; name: string; price: number; salon_id: string;
    salons: { name: string; city: string | null } | { name: string; city: string | null }[] | null;
    package_services: { position: number; services: { name: string; price: number; active: boolean } | { name: string; price: number; active: boolean }[] | null }[] | null;
  };
  const first = <T,>(v: T | T[] | null): T | null => (Array.isArray(v) ? (v[0] ?? null) : v);
  return ((data ?? []) as unknown as Row[])
    .flatMap((r) => {
      const lines = [...(r.package_services ?? [])].sort((a, b) => a.position - b.position).map((l) => first(l.services));
      // A package with a service that is gone can't be booked.
      if (lines.length < 2 || lines.some((l) => !l || !l.active)) return [];
      const worth = lines.reduce((sum, l) => sum + Number(l!.price), 0);
      const salon = first(r.salons);
      return [{
        id: r.id, name: r.name, price: Number(r.price), worth, saving: worth - Number(r.price),
        services: lines.map((l) => l!.name), salonId: r.salon_id, salonName: salon?.name ?? '', city: salon?.city ?? null,
      }];
    })
    .filter((d) => d.saving > 0)
    .sort((a, b) => b.saving - a.saving);
}

export async function listSalons(city?: string): Promise<SalonSummary[]> {
  let q = supabase.from('salons').select('id, name, city, address, latitude, longitude, categories, salon_photos(path, position), reviews(rating), services(name, price, active), promotions(active, ends_on), staff(active, working_hours(weekday, start_time, end_time))');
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
      categories: s.categories,
      // When anyone there is working: what "open now" is judged by.
      hours: ((s.staff ?? []) as { active: boolean; working_hours: { weekday: number; start_time: string; end_time: string }[] }[])
        .filter((m) => m.active)
        .flatMap((m) => m.working_hours.map((h) => ({ weekday: h.weekday, from: h.start_time.slice(0, 5), to: h.end_time.slice(0, 5) }))),
      fromPrice: cheapest((s.services ?? []) as { price: number; active: boolean }[]),
      serviceNames: ((s.services ?? []) as { name: string; active: boolean }[]).filter((x) => x.active).map((x) => x.name),
      hasOffers: ((s.promotions ?? []) as unknown as { active: boolean; ends_on: string }[]).some((p) => p.active && p.ends_on >= todayLocal()),
      ...summarise((s.reviews ?? []) as { rating: number }[]),
      coverPhotoUrl: first ? publicUrl(first) : null,
    };
  });
}

const average = (n: number[]) => (n.length ? n.reduce((a, b) => a + b, 0) / n.length : null);

export async function getSalon(id: string): Promise<SalonDetail> {
  const [salon, staff, services, reviews] = await Promise.all([
    supabase
      .from('salons')
      .select('id, name, city, address, description, phone, booking_horizon_days, price_mode, salon_photos(path, position)')
      .eq('id', id)
      .single(),
    supabase
      .from('staff')
      .select('id, display_name, photo_path, staff_services(service_id, price), working_hours(weekday)')
      .eq('salon_id', id)
      .eq('active', true)
      .order('display_name'),
    supabase
      .from('services')
      .select('id, name, price, work_minutes, wait_minutes, finish_minutes, category, featured')
      .eq('salon_id', id)
      .eq('active', true)
      .order('name'),
    supabase
      .from('reviews')
      .select('id, author_name, staff_name, staff_id, staff_rating, staff_comment, rating, comment, created_at')
      .eq('salon_id', id)
      .order('created_at', { ascending: false }),
  ]);
  if (salon.error) throw salon.error;
  if (staff.error) throw staff.error;
  if (services.error) throw services.error;
  if (reviews.error) throw reviews.error;
  const photos = sortedPaths(salon.data.salon_photos as PhotoRow[] | null).map(publicUrl);
  const activeServiceIds = new Set((services.data ?? []).map((s) => s.id));
  const packs = await supabase
    .from('packages')
    .select('id, name, description, price, package_services(service_id, position)')
    .eq('salon_id', id)
    .eq('active', true)
    .order('price');
  if (packs.error) throw packs.error;
  return {
    packages: (packs.data ?? []).map((p) => ({
      id: p.id,
      name: p.name,
      description: p.description,
      price: Number(p.price),
      serviceIds: [...p.package_services].sort((x, y) => x.position - y.position).map((x) => x.service_id),
    })),
    id: salon.data.id,
    name: salon.data.name,
    city: salon.data.city,
    address: salon.data.address,
    description: salon.data.description,
    phone: salon.data.phone,
    bookingHorizonDays: salon.data.booking_horizon_days,
    priceMode: salon.data.price_mode === 'worker' ? 'worker' : 'salon',
    coverPhotoUrl: photos[0] ?? null,
    photos,
    ...summarise(reviews.data ?? []),
    reviews: (reviews.data ?? []).map((r) => ({
      id: r.id, author: r.author_name, staffName: r.staff_name, rating: r.rating, comment: r.comment, createdAt: r.created_at,
      staffId: r.staff_id,
      staffRating: r.staff_rating,
      staffComment: r.staff_comment,
    })),
    staff: (staff.data ?? []).map((m) => ({
      id: m.id,
      name: m.display_name,
      photoUrl: m.photo_path ? publicUrl(m.photo_path) : null,
      weekdays: ((m.working_hours ?? []) as { weekday: number }[]).map((h) => h.weekday),
      rating: average((reviews.data ?? []).flatMap((r) => (r.staff_id === m.id && r.staff_rating ? [r.staff_rating] : []))),
      serviceIds: ((m.staff_services ?? []) as { service_id: string }[])
        .map((r) => r.service_id)
        .filter((sid) => activeServiceIds.has(sid)),
      // Worker prices count only when the salon prices per worker.
      prices: Object.fromEntries(
        ((m.staff_services ?? []) as { service_id: string; price: number | null }[])
          .filter((r) => salon.data.price_mode === 'worker' && r.price !== null && activeServiceIds.has(r.service_id))
          .map((r) => [r.service_id, Number(r.price)]),
      ),
    })),
    services: (services.data ?? []).map((s) => {
      const base = Number(s.price);
      // What each worker who does it charges: their own price, or the service's.
      const charged = (staff.data ?? []).flatMap((m) => {
        const link = ((m.staff_services ?? []) as { service_id: string; price: number | null }[]).find((r) => r.service_id === s.id);
        return link ? [salon.data.price_mode !== 'worker' || link.price === null ? base : Number(link.price)] : [];
      });
      const from = charged.length ? Math.min(...charged) : base;
      return {
        id: s.id,
        name: s.name,
        price: base,
        minutes: s.work_minutes + s.wait_minutes + s.finish_minutes,
        category: s.category,
        featured: s.featured,
        fromPrice: from,
        varies: charged.length > 0 && Math.max(...charged) > from,
      };
    }),
  };
}

export async function listStaffPhotos(staffId: string): Promise<{ id: string; url: string }[]> {
  const { data, error } = await supabase
    .from('staff_photos')
    .select('id, path')
    .eq('staff_id', staffId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data ?? []).map((p) => ({ id: p.id, url: publicUrl(p.path) }));
}
