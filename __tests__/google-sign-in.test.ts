import * as WebBrowser from 'expo-web-browser';

import { signInWithGoogle } from '../src/api/auth';
import { supabase } from '../src/lib/supabase';

jest.mock('expo-linking', () => ({ createURL: () => 'bookiraj://auth-callback' }));
jest.mock('expo-web-browser', () => ({ openAuthSessionAsync: jest.fn() }));
jest.mock('../src/lib/supabase', () => ({
  supabase: {
    auth: {
      signInWithOAuth: jest.fn(async () => ({ data: { url: 'https://google' }, error: null })),
      setSession: jest.fn(async () => ({ error: null })),
    },
    rpc: jest.fn(async () => ({ error: null })),
  },
}));

const browser = WebBrowser.openAuthSessionAsync as jest.Mock;
beforeEach(() => jest.clearAllMocks());

test('stores the session from the redirect and claims staff invites', async () => {
  browser.mockResolvedValue({ type: 'success', url: 'bookiraj://auth-callback#access_token=a&refresh_token=r' });
  await signInWithGoogle();
  expect(supabase.auth.setSession).toHaveBeenCalledWith({ access_token: 'a', refresh_token: 'r' });
  expect(supabase.rpc).toHaveBeenCalledWith('claim_staff_invites');
});

test('closing the browser does nothing', async () => {
  browser.mockResolvedValue({ type: 'cancel' });
  await signInWithGoogle();
  expect(supabase.auth.setSession).not.toHaveBeenCalled();
});

test('a redirect carrying an error is thrown', async () => {
  browser.mockResolvedValue({ type: 'success', url: 'bookiraj://auth-callback?error_description=denied' });
  await expect(signInWithGoogle()).rejects.toThrow('denied');
});
