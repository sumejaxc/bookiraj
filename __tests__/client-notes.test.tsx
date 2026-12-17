import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import Client from '../app/(salon)/clients/client';
import * as WorkerHistoryHost from '../src/features/setup/WorkerHistory';
import { saveClientNotes } from '../src/api/clients';
import { staffHistory } from '../src/api/staffHistory';
import { initI18n } from '../src/lib/i18n';
import en from '../src/locales/en.json';

jest.mock('../src/lib/supabase', () => ({ supabase: {} }));
jest.mock('expo-router', () => ({ useLocalSearchParams: () => ({ id: 'c1' }), useRouter: () => ({ push: jest.fn() }) }));
jest.mock('../src/features/mode/useMode', () => ({ useMode: () => ({ salonId: 's1' }) }));
jest.mock('../src/api/clients', () => ({
  clientHistory: jest.fn().mockResolvedValue({ name: 'Ana Hodzic', phone: '+38761123456', since: '2026-01-01T00:00:00.000Z', photoUrl: null, notes: 'Boja 6.1', visits: [] }),
  saveClientNotes: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('../src/api/staffHistory', () => ({ staffHistory: jest.fn() }));

beforeAll(() => initI18n('en'));
const wrap = (ui: React.ReactElement) => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  return <QueryClientProvider client={client}>{ui}</QueryClientProvider>;
};

test('a client page shows the salon notes and saves a change', async () => {
  await render(wrap(<Client />));
  const box = await screen.findByLabelText(en.clients.notes);
  expect(box.props.value).toBe('Boja 6.1');
  expect(screen.getByRole('button', { name: en.clients.notesSave })).toBeDisabled();
  await fireEvent.changeText(box, 'Boja 6.1, bez amonijaka');
  await fireEvent.press(screen.getByText(en.clients.notesSave));
  await waitFor(() => expect(saveClientNotes).toHaveBeenCalledWith('s1', 'c1', 'Boja 6.1, bez amonijaka'));
  expect(await screen.findByText(en.clients.notesSaved)).toBeTruthy();
});

test('the worker history counts kept visits and their income, not no-shows', async () => {
  (staffHistory as jest.Mock).mockResolvedValue([
    { id: 'a', startsAt: '2026-12-10T09:00:00.000Z', clientName: 'Ana H.', services: ['Cut'], price: 20, noShow: false },
    { id: 'b', startsAt: '2026-12-09T09:00:00.000Z', clientName: 'Edin K.', services: ['Cut'], price: 20, noShow: false },
    { id: 'c', startsAt: '2026-12-08T09:00:00.000Z', clientName: 'Mia S.', services: ['Colour'], price: 80, noShow: true },
  ]);
  await render(wrap(<WorkerHistoryHost.WorkerHistory salonId="s1" staffId="st1" />));
  expect(await screen.findByText('Mia S.')).toBeTruthy();
  expect(screen.getByText('2')).toBeTruthy();
  expect(screen.getByText('40,00 KM')).toBeTruthy();
  expect(screen.getByText(en.calendar.noShow)).toBeTruthy();
});
