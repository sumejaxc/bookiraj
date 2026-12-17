import type { TablesInsert, TablesUpdate } from '../lib/database.types';
import i18n from '../lib/i18n';
import { SALONS_QUERY_KEY, queryClient } from '../lib/queryClient';
import { supabase } from '../lib/supabase';

export type ServiceInput = {
  id?: string;
  salonId: string;
  name: string;
  price: number;
  workMinutes: number;
  waitMinutes: number;
  finishMinutes: number;
  cleanupMinutes: number;
  // Its colour on the calendar; empty lets the app choose.
  color?: string | null;
  staffIds: string[];
  // A group heading such as "Šišanje", and whether it goes first on the salon's page.
  category?: string | null;
  featured?: boolean;
  // Each worker's own price for this service; missing or null = the service's price.
  staffPrices?: Record<string, number | null>;
};

export type SalonPatch = {
  name?: string;
  address?: string | null;
  city?: string | null;
  description?: string | null;
  phone?: string | null;
  notificationEmail?: string | null;
  cancelCutoffHours?: number;
  categories?: string[];
  latitude?: number | null;
  longitude?: number | null;
};

export type WorkingHoursRow = { weekday: number; start: string; end: string };

const t = (key: string) => i18n.t(key);

function newId(): string {
  // Only used for storage file names; collisions are not a concern.
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = Math.floor(Math.random() * 16);
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

export async function createSalon(input: {
  name: string;
  city: string;
  address: string;
  phone: string;
}): Promise<string> {
  const { data, error } = await supabase.rpc('create_salon', {
    p_name: input.name,
    p_city: input.city,
    p_address: input.address,
    p_phone: input.phone,
  });
  if (error) throw error;
  await queryClient.invalidateQueries({ queryKey: SALONS_QUERY_KEY });
  return data as string;
}

export async function updateSalon(id: string, patch: SalonPatch): Promise<void> {
  const { notificationEmail, cancelCutoffHours, ...rest } = patch;
  if (cancelCutoffHours !== undefined && !(Number.isFinite(cancelCutoffHours) && cancelCutoffHours >= 0)) {
    throw new Error(t('setup.cutoffInvalid'));
  }
  const update: TablesUpdate<'salons'> = { ...rest };
  if (cancelCutoffHours !== undefined) update.cancel_cutoff_minutes = Math.round(cancelCutoffHours * 60);
  if (Object.keys(update).length > 0) {
    const { error } = await supabase.from('salons').update(update).eq('id', id);
    if (error) throw error;
  }
  if (notificationEmail !== undefined) {
    const { error } = await supabase
      .from('salon_private')
      .upsert({ salon_id: id, notification_email: notificationEmail });
    if (error) throw error;
  }
  await queryClient.invalidateQueries({ queryKey: SALONS_QUERY_KEY });
}

export async function savePackage(a: {
  id?: string;
  salonId: string;
  name: string;
  description: string;
  price: number;
  serviceIds: string[];
}): Promise<void> {
  const { error } = await supabase.rpc('save_package', {
    p_salon_id: a.salonId,
    p_name: a.name,
    p_description: a.description,
    p_price: a.price,
    p_service_ids: a.serviceIds,
    p_id: a.id,
  });
  if (error) throw error;
}

export async function removePackage(id: string): Promise<void> {
  const { error } = await supabase.from('packages').update({ active: false }).eq('id', id);
  if (error) throw error;
}

export function validateService(input: ServiceInput): void {
  const ints = [input.workMinutes, input.waitMinutes, input.finishMinutes, input.cleanupMinutes];
  if (!ints.every((n) => Number.isInteger(n) && n >= 0) || input.workMinutes <= 0) {
    throw new Error(t('setup.minutesInvalid'));
  }
  // Mirrors the DB check: finishing time only makes sense after a wait.
  if (input.waitMinutes === 0 && input.finishMinutes > 0) throw new Error(t('setup.finishNeedsWait'));
  if (!Number.isFinite(input.price) || input.price < 0) throw new Error(t('setup.priceInvalid'));
  if (!input.name.trim()) throw new Error(t('setup.required'));
}

export async function saveService(input: ServiceInput): Promise<string> {
  validateService(input);
  const row: TablesInsert<'services'> = {
    ...(input.id ? { id: input.id } : {}),
    salon_id: input.salonId,
    name: input.name.trim(),
    price: input.price,
    work_minutes: input.workMinutes,
    wait_minutes: input.waitMinutes,
    finish_minutes: input.finishMinutes,
    cleanup_minutes: input.cleanupMinutes,
    category: input.category?.trim().slice(0, 40) || null,
    featured: !!input.featured,
    color: input.color ?? null,
  };
  const { data, error } = await supabase
    .from('services')
    .upsert(row)
    .select('id')
    .single();
  if (error) throw error;
  const serviceId = data.id;

  // Atomic: a failed call leaves the existing links untouched.
  const { error: linkError } = await supabase.rpc('set_service_staff', {
    p_service_id: serviceId,
    p_staff_ids: input.staffIds,
    // Prices are sent only when the form showed them, so a salon on one price keeps what workers had.
    ...(input.staffPrices ? { p_prices: input.staffIds.map((id) => input.staffPrices![id] ?? null) } : {}),
  });
  if (linkError) throw linkError;
  return serviceId;
}

export async function setServiceActive(id: string, active: boolean): Promise<void> {
  const { error } = await supabase.from('services').update({ active }).eq('id', id);
  if (error) throw error;
}

async function uploadJpeg(path: string, uri: string): Promise<void> {
  const body = await (await fetch(uri)).arrayBuffer();
  const { error } = await supabase.storage
    .from('salon-photos')
    .upload(path, body, { contentType: 'image/jpeg', upsert: false });
  if (error) throw error;
}

export async function saveStaff(input: {
  id?: string;
  salonId: string;
  displayName: string;
  photoUri?: string;
  inviteEmail?: string;
  serviceIds?: string[];
}): Promise<string> {
  const name = input.displayName.trim();
  if (!name) throw new Error(t('setup.required'));
  const row: TablesInsert<'staff'> = {
    ...(input.id ? { id: input.id } : {}),
    salon_id: input.salonId,
    display_name: name,
  };
  if (input.photoUri) {
    const path = `${input.salonId}/staff/${newId()}.jpg`;
    await uploadJpeg(path, input.photoUri);
    row.photo_path = path;
  }
  const { data, error } = await supabase
    .from('staff')
    .upsert(row)
    .select('id')
    .single();
  if (error) throw error;
  if (input.serviceIds) await setStaffServices(data.id, input.serviceIds);
  const email = input.inviteEmail?.trim();
  if (email) {
    const { error: invError } = await supabase
      .from('staff_invites')
      .insert({ salon_id: input.salonId, staff_id: data.id, email });
    if (invError) throw invError;
  }
  return data.id;
}

export async function setStaffServices(staffId: string, serviceIds: string[]): Promise<void> {
  const { error } = await supabase.rpc('set_staff_services', {
    p_staff_id: staffId,
    p_service_ids: serviceIds,
  });
  if (error) throw error;
}

export async function setStaffActive(id: string, active: boolean): Promise<void> {
  const { error } = await supabase.from('staff').update({ active }).eq('id', id);
  if (error) throw error;
}

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;

export async function saveWorkingHours(staffId: string, rows: WorkingHoursRow[]): Promise<void> {
  for (const r of rows) {
    if (!(r.weekday >= 1 && r.weekday <= 7) || !HHMM.test(r.start) || !HHMM.test(r.end) || r.start >= r.end) {
      throw new Error(t('setup.hoursInvalid'));
    }
  }
  // Atomic: if any row is rejected the existing hours stay as they were.
  const { error } = await supabase.rpc('replace_working_hours', { p_staff_id: staffId, p_rows: rows });
  if (error) throw error;
}

// The worker stops appearing; past appointments and reviews keep their name.
export async function removeStaff(staffId: string): Promise<void> {
  const { error } = await supabase.rpc('remove_staff', { p_staff_id: staffId });
  if (error) throw error;
}

export async function addTimeOff(staffId: string, from: Date, to: Date, note?: string): Promise<void> {
  if (!(from.getTime() < to.getTime())) throw new Error(t('setup.timeOffInvalid'));
  const { error } = await supabase.from('time_off').insert({
    staff_id: staffId,
    period: `[${from.toISOString()},${to.toISOString()})`,
    note: note?.trim() || null,
  });
  if (error) throw error;
}

export async function removeTimeOff(id: string): Promise<void> {
  const { error } = await supabase.from('time_off').delete().eq('id', id);
  if (error) throw error;
}

export async function addPhoto(salonId: string, uri: string): Promise<void> {
  const path = `${salonId}/gallery/${newId()}.jpg`;
  await uploadJpeg(path, uri);
  const { data: last } = await supabase
    .from('salon_photos')
    .select('position')
    .eq('salon_id', salonId)
    .order('position', { ascending: false })
    .limit(1);
  const position = (last?.[0]?.position ?? -1) + 1;
  const { error } = await supabase.from('salon_photos').insert({ salon_id: salonId, path, position });
  if (error) {
    await supabase.storage.from('salon-photos').remove([path]);
    throw error;
  }
}

export async function removePhoto(photoId: string): Promise<void> {
  const { data, error } = await supabase.from('salon_photos').select('path').eq('id', photoId).single();
  if (error) throw error;
  const { error: delError } = await supabase.from('salon_photos').delete().eq('id', photoId);
  if (delError) throw delError;
  await supabase.storage.from('salon-photos').remove([data.path]);
}

// Photos of one hairdresser's work, shown on their page.
export async function addStaffPhoto(salonId: string, staffId: string, uri: string): Promise<void> {
  const path = `${salonId}/work/${newId()}.jpg`;
  await uploadJpeg(path, uri);
  const { error } = await supabase.from('staff_photos').insert({ staff_id: staffId, path });
  if (error) {
    await supabase.storage.from('salon-photos').remove([path]);
    throw error;
  }
}

export async function removeStaffPhoto(photoId: string): Promise<void> {
  const { data, error } = await supabase.from('staff_photos').select('path').eq('id', photoId).single();
  if (error) throw error;
  const { error: delError } = await supabase.from('staff_photos').delete().eq('id', photoId);
  if (delError) throw delError;
  await supabase.storage.from('salon-photos').remove([data.path]);
}

export function photoUrl(path: string): string {
  return supabase.storage.from('salon-photos').getPublicUrl(path).data.publicUrl;
}

export type PriceMode = 'salon' | 'worker';

export async function getPriceMode(salonId: string): Promise<PriceMode> {
  const { data, error } = await supabase.from('salons').select('price_mode').eq('id', salonId).single();
  if (error) throw error;
  return data.price_mode === 'worker' ? 'worker' : 'salon';
}

export async function setPriceMode(salonId: string, mode: PriceMode): Promise<void> {
  const { error } = await supabase.from('salons').update({ price_mode: mode }).eq('id', salonId);
  if (error) throw error;
}
