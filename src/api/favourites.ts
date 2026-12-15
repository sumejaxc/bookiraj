import { supabase } from '../lib/supabase';

export async function myFavourites(): Promise<string[]> {
  const { data, error } = await supabase.from('favourites').select('salon_id').order('created_at', { ascending: false });
  if (error) throw error;
  return (data ?? []).map((r) => r.salon_id);
}

export async function setFavourite(salonId: string, on: boolean): Promise<void> {
  const q = supabase.from('favourites');
  const { error } = on ? await q.insert({ salon_id: salonId }) : await q.delete().eq('salon_id', salonId);
  if (error && error.code !== '23505') throw error;
}
