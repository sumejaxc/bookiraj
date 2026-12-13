import { SALONS_QUERY_KEY, queryClient } from '../lib/queryClient';
import { supabase } from '../lib/supabase';

export type SignUpInput = {
  fullName: string;
  email: string;
  phone: string;
  password: string;
  locale: 'bs' | 'en';
};

export async function signUp(input: SignUpInput): Promise<void> {
  const { error } = await supabase.auth.signUp({
    email: input.email,
    password: input.password,
    options: {
      data: { full_name: input.fullName, phone: input.phone, locale: input.locale },
    },
  });
  if (error) throw error;
}

export async function signIn(email: string, password: string): Promise<void> {
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw error;
  const { error: claimError } = await supabase.rpc('claim_staff_invites');
  if (claimError) throw claimError;
  // Staff invites may have just granted salon access; refetch any cached salon list.
  await queryClient.invalidateQueries({ queryKey: SALONS_QUERY_KEY });
}

export async function signOut(): Promise<void> {
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
}

export async function resendVerification(email: string): Promise<void> {
  const { error } = await supabase.auth.resend({ type: 'signup', email });
  if (error) throw error;
}

export async function setProfileLocale(locale: 'bs' | 'en'): Promise<void> {
  const { data } = await supabase.auth.getSession();
  const id = data.session?.user.id;
  if (!id) return;
  const { error } = await supabase.from('profiles').update({ locale }).eq('id', id);
  if (error) throw error;
}
