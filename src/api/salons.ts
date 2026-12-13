import { supabase } from '../lib/supabase';

export type SalonSummary = {
  id: string;
  name: string;
  city: string | null;
  address: string | null;
  coverPhotoUrl: string | null;
};

export type SalonDetail = SalonSummary & {
  description: string | null;
  phone: string | null;
  bookingHorizonDays: number;
  photos: string[];
  staff: { id: string; name: string; photoUrl: string | null; serviceIds: string[] }[];
  services: { id: string; name: string; price: number; minutes: number }[];
};

const publicUrl = (path: string) => supabase.storage.from('salon-photos').getPublicUrl(path).data.publicUrl;

type PhotoRow = { path: string; position: number };
const sortedPaths = (rows: PhotoRow[] | null) =>
  [...(rows ?? [])].sort((a, b) => a.position - b.position).map((r) => r.path);

export async function listCities(): Promise<string[]> {
  const { data, error } = await supabase.from('salons').select('city').not('city', 'is', null);
  if (error) throw error;
  const cities = new Set((data ?? []).map((r) => r.city as string).filter((c) => c.trim() !== ''));
  return [...cities].sort((a, b) => a.localeCompare(b));
}

export async function listSalons(city?: string): Promise<SalonSummary[]> {
  let q = supabase.from('salons').select('id, name, city, address, salon_photos(path, position)');
  if (city) q = q.eq('city', city);
  const { data, error } = await q.order('name');
  if (error) throw error;
  return (data ?? []).map((s) => {
    const first = sortedPaths(s.salon_photos as PhotoRow[] | null)[0];
    return {
      id: s.id,
      name: s.name,
      city: s.city,
      address: s.address,
      coverPhotoUrl: first ? publicUrl(first) : null,
    };
  });
}

export async function getSalon(id: string): Promise<SalonDetail> {
  const [salon, staff, services] = await Promise.all([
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
  ]);
  if (salon.error) throw salon.error;
  if (staff.error) throw staff.error;
  if (services.error) throw services.error;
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
