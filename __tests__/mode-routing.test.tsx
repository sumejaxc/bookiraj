import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import React from 'react';

import CreateSalon from '../app/onboarding/create-salon';
import { createSalon } from '../src/api/salonAdmin';
import { AuthGate } from '../src/features/auth/AuthGate';
import { resetModeOverride, setModeOverride } from '../src/features/mode/useMode';
import { initI18n } from '../src/lib/i18n';
import { SALONS_QUERY_KEY } from '../src/lib/queryClient';
import en from '../src/locales/en.json';

const salonRow = { salon_id: 's1', salons: { id: 's1', name: 'Salon Lana' } };
let mockRows: unknown[] = [];
let mockSegments: string[] = ['(client)'];
const mockReplace = jest.fn((href: string) => {
  mockSegments = href.replace(/^\//, '').split('/').filter(Boolean);
});

jest.mock('../src/lib/supabase', () => ({
  supabase: {
    from: jest.fn(() => ({
      select: () => ({ eq: () => Promise.resolve({ data: mockRows, error: null }) }),
    })),
  },
}));
jest.mock('../src/features/auth/useSession', () => ({
  useSession: () => ({
    session: { user: { id: 'u1', email_confirmed_at: '2026-01-01' } },
    loading: false,
  }),
}));
jest.mock('../src/api/salonAdmin', () => ({ createSalon: jest.fn() }));
jest.mock('expo-router', () => ({
  useRouter: () => ({ replace: mockReplace }),
  useSegments: () => mockSegments,
}));

let client: QueryClient;
const tree = (children: React.ReactNode = null) => (
  <QueryClientProvider client={client}>
    <AuthGate>{children}</AuthGate>
  </QueryClientProvider>
);
// Let queries resolve and effects run.
const settle = () => act(() => new Promise((r) => setTimeout(r, 20)));

beforeAll(() => initI18n('en'));
beforeEach(() => {
  jest.clearAllMocks();
  client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  resetModeOverride();
  mockRows = [];
  mockSegments = ['(client)'];
});
afterEach(() => client.clear());

test('after create-salon succeeds you land on setup and stay there', async () => {
  mockSegments = ['onboarding', 'create-salon'];
  (createSalon as jest.Mock).mockImplementation(async () => {
    mockRows = [salonRow];
    await client.invalidateQueries({ queryKey: SALONS_QUERY_KEY });
    return 's1';
  });
  const view = await render(tree(<CreateSalon />));
  await settle();
  expect(mockReplace).not.toHaveBeenCalled();

  await fireEvent.changeText(screen.getByPlaceholderText(en.setup.name), 'Salon Lana');
  await fireEvent.changeText(screen.getByPlaceholderText(en.setup.city), 'Sarajevo');
  await fireEvent.press(screen.getByText(en.setup.create));
  await waitFor(() => expect(mockReplace).toHaveBeenCalledWith('/(salon)/setup'));

  // Now on (salon)/setup: re-render with the new segments and let everything settle.
  await view.rerender(tree());
  await settle();
  await client.invalidateQueries({ queryKey: SALONS_QUERY_KEY });
  await view.rerender(tree());
  await settle();
  expect(mockSegments).toEqual(['(salon)', 'setup']);
  expect(mockReplace).toHaveBeenCalledTimes(1);
});

test('a client-only user who opens (salon) is sent to (client) exactly once', async () => {
  mockSegments = ['(salon)', 'calendar'];
  const view = await render(tree());
  await waitFor(() => expect(mockReplace).toHaveBeenCalledWith('/(client)'));
  await view.rerender(tree());
  await settle();
  expect(mockReplace).toHaveBeenCalledTimes(1);
});

test('no redirect while memberships are loading', async () => {
  mockSegments = ['(salon)', 'calendar'];
  const { supabase } = jest.requireMock('../src/lib/supabase');
  (supabase.from as jest.Mock).mockImplementationOnce(() => ({
    select: () => ({ eq: () => new Promise(() => {}) }),
  }));
  await render(tree());
  await settle();
  expect(mockReplace).not.toHaveBeenCalled();
});

test('a salon member opening the app goes to the calendar once; mode switches still work', async () => {
  mockRows = [salonRow];
  const view = await render(tree());
  await waitFor(() => expect(mockReplace).toHaveBeenCalledWith('/(salon)/calendar'));
  await view.rerender(tree());
  await settle();
  expect(mockReplace).toHaveBeenCalledTimes(1);

  // Profile switches to client and navigates to (client): the gate leaves it there.
  await act(() => setModeOverride('client'));
  mockSegments = ['(client)'];
  await view.rerender(tree());
  await settle();
  expect(mockReplace).toHaveBeenCalledTimes(1);

  // Switching back to salon while in (client) goes to the calendar again.
  await act(() => setModeOverride('salon'));
  await settle();
  expect(mockReplace).toHaveBeenCalledTimes(2);
  expect(mockReplace).toHaveBeenLastCalledWith('/(salon)/calendar');
});
