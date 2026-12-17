import { supabase } from '../lib/supabase';

export type PromotionKind = 'discount' | 'exclusive';

export type Promotion = {
  id: string;
  kind: PromotionKind;
  name: string;
  percent: number;
  startsOn: string; // YYYY-MM-DD
  endsOn: string;
  weekdays: number[] | null; // ISO weekdays; null = every day
  fromTime: string | null; // HH:mm
  toTime: string | null;
  maxUses: number | null;
  spotsLeft: number | null;
  // Empty means every service of the salon.
  serviceIds: string[];
};

export type PromotionInput = Omit<Promotion, 'id' | 'spotsLeft'> & { id?: string };

const hm = (v: string | null) => (v ? v.slice(0, 5) : null);

// Promotions that are running or coming up, soonest first.
export async function listPromotions(salonId: string): Promise<Promotion[]> {
  const { data, error } = await supabase.rpc('salon_promotions', { p_salon_id: salonId });
  if (error) throw error;
  return (data ?? []).map((r) => ({
    id: r.id,
    kind: r.kind as PromotionKind,
    name: r.name,
    percent: r.percent,
    startsOn: r.starts_on,
    endsOn: r.ends_on,
    weekdays: r.weekdays,
    fromTime: hm(r.from_time),
    toTime: hm(r.to_time),
    maxUses: r.max_uses,
    spotsLeft: r.spots_left,
    serviceIds: r.service_ids,
  }));
}

export function validatePromotion(p: PromotionInput): string | null {
  if (!p.name.trim()) return 'name';
  if (p.percent < 5 || p.percent > 90) return 'percent';
  if (p.endsOn < p.startsOn) return 'dates';
  if ((p.fromTime === null) !== (p.toTime === null)) return 'times';
  if (p.fromTime && p.toTime && p.fromTime >= p.toTime) return 'times';
  if (p.kind === 'exclusive' && (!p.maxUses || p.maxUses < 1)) return 'places';
  return null;
}

export async function savePromotion(salonId: string, p: PromotionInput): Promise<string> {
  const { data, error } = await supabase.rpc('save_promotion', {
    p_salon_id: salonId,
    p_kind: p.kind,
    p_name: p.name,
    p_percent: p.percent,
    p_starts_on: p.startsOn,
    p_ends_on: p.endsOn,
    p_weekdays: p.weekdays && p.weekdays.length < 7 ? p.weekdays : null,
    p_from_time: p.fromTime,
    p_to_time: p.toTime,
    p_max_uses: p.kind === 'exclusive' ? p.maxUses : null,
    p_service_ids: p.serviceIds,
    ...(p.id ? { p_id: p.id } : {}),
  });
  if (error) throw error;
  return data;
}

export async function removePromotion(id: string): Promise<void> {
  const { error } = await supabase.rpc('remove_promotion', { p_id: id });
  if (error) throw error;
}

// What the client pays for these services at this time, and what promotion made it cheaper.
export async function quoteBooking(a: { salonId: string; serviceIds: string[]; startsAt: string; staffId?: string }): Promise<{ total: number; listTotal: number; names: string | null }> {
  const { data, error } = await supabase.rpc('quote_booking', { p_salon_id: a.salonId, p_service_ids: a.serviceIds, p_starts_at: a.startsAt, ...(a.staffId ? { p_staff_id: a.staffId } : {}) });
  if (error) throw error;
  const q = data[0];
  return { total: Number(q.total), listTotal: Number(q.list_total), names: q.promotion_names };
}
