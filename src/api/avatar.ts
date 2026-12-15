import { supabase } from '../lib/supabase';

const BUCKET = 'avatars';
const HOUR = 3600;

function fileId(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = Math.floor(Math.random() * 16);
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

async function signed(paths: string[]): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  if (!paths.length) return out;
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrls(paths, HOUR);
  if (error) throw error;
  (data ?? []).forEach((d) => d.path && d.signedUrl && out.set(d.path, d.signedUrl));
  return out;
}

// The signed-in person's own picture, or null.
export async function myAvatarUrl(userId: string): Promise<string | null> {
  const { data, error } = await supabase.from('profiles').select('avatar_path').eq('id', userId).single();
  if (error) throw error;
  if (!data.avatar_path) return null;
  return (await signed([data.avatar_path])).get(data.avatar_path) ?? null;
}

// Uploads a new picture and drops the old one.
export async function changeMyAvatar(userId: string, uri: string): Promise<void> {
  const { data: before } = await supabase.from('profiles').select('avatar_path').eq('id', userId).single();
  const path = `${userId}/${fileId()}.jpg`;
  const body = await (await fetch(uri)).arrayBuffer();
  const { error } = await supabase.storage.from(BUCKET).upload(path, body, { contentType: 'image/jpeg', upsert: false });
  if (error) throw error;
  const { error: rpcError } = await supabase.rpc('set_my_avatar', { p_path: path });
  if (rpcError) {
    await supabase.storage.from(BUCKET).remove([path]);
    throw rpcError;
  }
  if (before?.avatar_path) await supabase.storage.from(BUCKET).remove([before.avatar_path]);
}

export async function removeMyAvatar(userId: string): Promise<void> {
  const { data: before } = await supabase.from('profiles').select('avatar_path').eq('id', userId).single();
  const { error } = await supabase.rpc('set_my_avatar', { p_path: null });
  if (error) throw error;
  if (before?.avatar_path) await supabase.storage.from(BUCKET).remove([before.avatar_path]);
}

// For a salon: the pictures of the clients behind these bookings, by booking id. Clients without one are left out.
export async function bookingAvatarUrls(bookingIds: string[]): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  if (!bookingIds.length) return out;
  const { data, error } = await supabase.rpc('booking_avatars', { p_booking_ids: bookingIds });
  if (error) throw error;
  const urls = await signed([...new Set((data ?? []).map((r) => r.path))]);
  (data ?? []).forEach((r) => {
    const url = urls.get(r.path);
    if (url) out.set(r.booking_id, url);
  });
  return out;
}
