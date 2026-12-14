import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react-native';
import React from 'react';

import { AuthGate } from '../src/features/auth/AuthGate';
import { useSession } from '../src/features/auth/useSession';
import { peekModeOverride, resetModeOverride, setModeOverride } from '../src/features/mode/useMode';
import { SALONS_QUERY_KEY } from '../src/lib/queryClient';

jest.mock('../src/features/auth/useSession', () => ({ useSession: jest.fn() }));
jest.mock('../src/lib/supabase', () => ({ supabase: {} }));
// Group routing is covered in mode-routing.test.tsx; here memberships are a settled empty list.
jest.mock('../src/features/mode/useMode', () => ({
  ...jest.requireActual('../src/features/mode/useMode'),
  useMode: () => ({ mode: 'client', canUseSalon: false, settled: true, salonId: null, salons: [] }),
}));
let mockPhone = { pending: false, missing: false, needsInterests: false };
jest.mock('../src/features/auth/useProfilePhone', () => ({ useOnboarding: () => mockPhone }));
const mockReplace = jest.fn();
let mockSegments: string[] = ['(client)'];
jest.mock('expo-router', () => ({
  useRouter: () => ({ replace: mockReplace }),
  useSegments: () => mockSegments,
}));

const mocked = useSession as jest.Mock;
const sess = (id: string, confirmed: string | null) => ({
  session: { user: { id, email_confirmed_at: confirmed } },
  loading: false,
});

let client: QueryClient;
const mount = () =>
  render(
    <QueryClientProvider client={client}>
      <AuthGate>{null}</AuthGate>
    </QueryClientProvider>,
  );

beforeEach(() => {
  jest.clearAllMocks();
  mockSegments = ['(client)'];
  mockPhone = { pending: false, missing: false, needsInterests: false };
  client = new QueryClient({ defaultOptions: { queries: { gcTime: 0 } } });
  resetModeOverride();
});
afterEach(() => client.clear());

test('signed-in unverified session is sent to verify-email', async () => {
  mocked.mockReturnValue(sess('u1', null));
  await mount();
  expect(mockReplace).toHaveBeenCalledWith('/(auth)/verify-email');
});

test('verified session on an auth screen is sent home', async () => {
  mockSegments = ['(auth)', 'sign-in'];
  mocked.mockReturnValue(sess('u1', '2026-01-01'));
  await mount();
  expect(mockReplace).toHaveBeenCalledWith('/');
});

test('a signed-out visitor starts on the welcome screen', async () => {
  mocked.mockReturnValue({ session: null, loading: false });
  await mount();
  expect(mockReplace).toHaveBeenCalledWith('/welcome');
});

test('a shared salon link still opens for a signed-out visitor', async () => {
  mockSegments = ['(client)', 'salon', '[id]'];
  mocked.mockReturnValue({ session: null, loading: false });
  await mount();
  expect(mockReplace).not.toHaveBeenCalled();
});

const rerenderGate = (view: { rerender: (ui: React.ReactElement) => unknown }) =>
  view.rerender(
    <QueryClientProvider client={client}>
      <AuthGate>{null}</AuthGate>
    </QueryClientProvider>,
  );

test('sign-out clears cached salons and the mode override', async () => {
  mocked.mockReturnValue(sess('u1', '2026-01-01'));
  const view = await mount();
  client.setQueryData([...SALONS_QUERY_KEY, 'u1'], [{ id: 's1', name: 'X' }]);
  setModeOverride('client');
  mocked.mockReturnValue({ session: null, loading: false });
  await rerenderGate(view);
  expect(client.getQueryData([...SALONS_QUERY_KEY, 'u1'])).toBeUndefined();
  expect(peekModeOverride()).toBeNull();
});

test('switching to a different user clears cached salons and the mode override', async () => {
  mocked.mockReturnValue(sess('u1', '2026-01-01'));
  const view = await mount();
  client.setQueryData([...SALONS_QUERY_KEY, 'u1'], [{ id: 's1', name: 'X' }]);
  setModeOverride('client');
  mocked.mockReturnValue(sess('u2', '2026-01-01'));
  await rerenderGate(view);
  expect(client.getQueryData([...SALONS_QUERY_KEY, 'u1'])).toBeUndefined();
  expect(peekModeOverride()).toBeNull();
});

test('verified session on an auth screen goes to a pending return target (booking Confirm)', async () => {
  const { setAfterSignIn, clearAfterSignIn } = require('../src/features/auth/afterSignIn');
  const target = { pathname: '/book/[salonId]', params: { salonId: 's1', resume: '1' } };
  setAfterSignIn(target);
  mockSegments = ['(auth)', 'sign-in'];
  mocked.mockReturnValue(sess('u1', '2026-01-01'));
  await mount();
  expect(mockReplace).toHaveBeenCalledTimes(1);
  expect(mockReplace).toHaveBeenCalledWith(target);
  clearAfterSignIn();
});

test('a signed-in user without a phone number is asked for it', async () => {
  mockPhone = { pending: false, missing: true, needsInterests: true };
  mockSegments = ['(auth)', 'sign-in'];
  mocked.mockReturnValue(sess('u1', '2026-01-01'));
  await mount();
  expect(mockReplace).toHaveBeenCalledTimes(1);
  expect(mockReplace).toHaveBeenCalledWith('/complete-profile');
});

test('a new account is asked for interests once it has a phone', async () => {
  mockPhone = { pending: false, missing: false, needsInterests: true };
  mocked.mockReturnValue(sess('u1', '2026-01-01'));
  await mount();
  expect(mockReplace).toHaveBeenCalledWith('/interests');
});
