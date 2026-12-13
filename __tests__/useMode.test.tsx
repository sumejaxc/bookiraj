import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import React from 'react';

import { resetModeOverride, useMode } from '../src/features/mode/useMode';

let mockRows: unknown[] = [];

jest.mock('../src/lib/supabase', () => ({
  supabase: {
    auth: {
      getSession: jest.fn().mockResolvedValue({ data: { session: { user: { id: 'u1' } } } }),
      onAuthStateChange: jest.fn(() => ({ data: { subscription: { unsubscribe: jest.fn() } } })),
    },
    from: jest.fn(() => ({
      select: () => ({ eq: () => Promise.resolve({ data: mockRows, error: null }) }),
    })),
  },
}));

let client: QueryClient;

function wrapper({ children }: { children: React.ReactNode }) {
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

afterEach(() => client.clear());

beforeEach(() => {
  client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  resetModeOverride();
});

test('one membership: can use salon, defaults to salon mode', async () => {
  mockRows = [{ salon_id: 's1', salons: { id: 's1', name: 'Salon Lana' } }];
  const { result } = await renderHook(() => useMode(), { wrapper });
  await waitFor(() => expect(result.current.canUseSalon).toBe(true));
  expect(result.current.mode).toBe('salon');
  expect(result.current.salonId).toBe('s1');
  expect(result.current.salons).toEqual([{ id: 's1', name: 'Salon Lana' }]);
});

test('no membership: client mode', async () => {
  mockRows = [];
  const { result } = await renderHook(() => useMode(), { wrapper });
  await waitFor(() => expect(result.current.salons).toEqual([]));
  expect(result.current.canUseSalon).toBe(false);
  expect(result.current.mode).toBe('client');
  expect(result.current.salonId).toBeNull();
});

test('setMode switches to client for a salon member', async () => {
  mockRows = [{ salon_id: 's1', salons: { id: 's1', name: 'Salon Lana' } }];
  const { result } = await renderHook(() => useMode(), { wrapper });
  await waitFor(() => expect(result.current.canUseSalon).toBe(true));
  await act(() => result.current.setMode('client'));
  expect(result.current.mode).toBe('client');
});
