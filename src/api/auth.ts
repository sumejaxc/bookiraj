import * as AppleAuthentication from 'expo-apple-authentication';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';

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
  await claimStaffInvites();
}

async function claimStaffInvites(): Promise<void> {
  const { error: claimError } = await supabase.rpc('claim_staff_invites');
  if (claimError) throw claimError;
  // Staff invites may have just granted salon access; refetch any cached salon list.
  await queryClient.invalidateQueries({ queryKey: SALONS_QUERY_KEY });
}

// Opens Google in the system browser; Supabase sends the tokens back on our deep link.
export async function signInWithGoogle(): Promise<void> {
  const redirectTo = Linking.createURL('auth-callback');
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo, skipBrowserRedirect: true, queryParams: { prompt: 'select_account' } },
  });
  if (error) throw error;
  const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
  if (result.type !== 'success') return; // the user closed the browser

  const [beforeHash, hash = ''] = result.url.split('#');
  const answer = new URLSearchParams(hash || beforeHash.split('?')[1]);
  const access_token = answer.get('access_token');
  const refresh_token = answer.get('refresh_token');
  if (!access_token || !refresh_token) {
    throw new Error(answer.get('error_description') ?? 'Google sign-in failed');
  }
  const { error: sessionError } = await supabase.auth.setSession({ access_token, refresh_token });
  if (sessionError) throw sessionError;
  await claimStaffInvites();
}

// Native Apple sheet (iOS only); Supabase verifies the token Apple returns.
export async function signInWithApple(): Promise<void> {
  let credential: AppleAuthentication.AppleAuthenticationCredential;
  try {
    credential = await AppleAuthentication.signInAsync({
      requestedScopes: [
        AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
        AppleAuthentication.AppleAuthenticationScope.EMAIL,
      ],
    });
  } catch (e) {
    if ((e as { code?: string }).code === 'ERR_REQUEST_CANCELED') return;
    throw e;
  }
  if (!credential.identityToken) throw new Error('Apple sign-in failed');
  const { data, error } = await supabase.auth.signInWithIdToken({ provider: 'apple', token: credential.identityToken });
  if (error) throw error;
  // Apple sends the name only on the very first sign-in, and not inside the token.
  const fullName = [credential.fullName?.givenName, credential.fullName?.familyName].filter(Boolean).join(' ');
  if (fullName && data.user) {
    const { error: nameError } = await supabase.from('profiles').update({ full_name: fullName }).eq('id', data.user.id);
    if (nameError) throw nameError;
  }
  await claimStaffInvites();
}

// The email link opens the app on the screen for a new password.
export async function requestPasswordReset(email: string): Promise<void> {
  const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: Linking.createURL('reset-password') });
  if (error) throw error;
}

// Signs in with the tokens carried by the reset link.
export async function openResetLink(url: string): Promise<void> {
  const [beforeHash, hash = ''] = url.split('#');
  const answer = new URLSearchParams(hash || beforeHash.split('?')[1]);
  const access_token = answer.get('access_token');
  const refresh_token = answer.get('refresh_token');
  if (!access_token || !refresh_token) throw new Error(answer.get('error_description') ?? 'Invalid link');
  const { error } = await supabase.auth.setSession({ access_token, refresh_token });
  if (error) throw error;
}

export async function setPassword(password: string): Promise<void> {
  const { error } = await supabase.auth.updateUser({ password });
  if (error) throw error;
}

// The current password is checked first, so a borrowed phone can't change it.
export async function changePassword(email: string, current: string, next: string): Promise<void> {
  const { error } = await supabase.auth.signInWithPassword({ email, password: current });
  if (error) throw error;
  await setPassword(next);
}

export async function deleteAccount(): Promise<void> {
  const { error } = await supabase.rpc('delete_my_account');
  if (error) throw error;
  // The account no longer exists, so only the phone's session is left to drop.
  await supabase.auth.signOut({ scope: 'local' });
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

export async function getProfile(userId: string): Promise<{ full_name: string; phone: string }> {
  const { data, error } = await supabase.from('profiles').select('full_name, phone').eq('id', userId).single();
  if (error) throw error;
  return data;
}

export async function getOnboarding(userId: string): Promise<{ phone: string; interests: string[] | null }> {
  const { data, error } = await supabase.from('profiles').select('phone, interests').eq('id', userId).single();
  if (error) throw error;
  return data;
}

export async function saveInterests(userId: string, interests: string[]): Promise<void> {
  const { error } = await supabase.from('profiles').update({ interests }).eq('id', userId);
  if (error) throw error;
}

export async function completeProfile(userId: string, phone: string, locale: 'bs' | 'en'): Promise<void> {
  const { error } = await supabase.from('profiles').update({ phone, locale }).eq('id', userId);
  if (error) throw error;
}
