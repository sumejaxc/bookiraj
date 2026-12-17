import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import Salons from '../app/(client)/(tabs)/index';
import SalonPage from '../app/(client)/salon/[id]';
import { getSalon, listCities, listSalons } from '../src/api/salons';
import { formatKm } from '../src/lib/format';
import { initI18n } from '../src/lib/i18n';
import en from '../src/locales/en.json';

const mockPush = jest.fn();
jest.mock('../src/features/auth/useSession', () => ({ useSession: () => ({ session: null, loading: false }) }));
jest.mock('../src/lib/supabase', () => ({ supabase: {} }));
jest.mock('../src/api/salons', () => ({
  listCities: jest.fn(),
  listSalons: jest.fn(),
  getSalon: jest.fn(),
}));
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush }),
  useLocalSearchParams: () => ({ id: 'sal1' }),
}));

beforeAll(() => initI18n('en'));
beforeEach(() => {
  jest.clearAllMocks();
  (listCities as jest.Mock).mockResolvedValue(['Sarajevo', 'Tuzla']);
});

const wrap = (ui: React.ReactElement) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } })}>
      {ui}
    </QueryClientProvider>,
  );

const summary = (id: string, name: string, city: string) => ({
  id,
  name,
  city,
  address: 'Ulica 1',
  coverPhotoUrl: null,
});

test('formatKm uses comma decimals', () => {
  expect(formatKm(20)).toBe('20,00 KM');
  expect(formatKm(12.5)).toBe('12,50 KM');
});

test('the list shows salon names and filtering by city refetches', async () => {
  (listSalons as jest.Mock).mockImplementation(async (city?: string) =>
    city === 'Tuzla' ? [summary('b', 'Salon Tuzla', 'Tuzla')] : [summary('a', 'Salon Demo', 'Sarajevo')],
  );
  await wrap(<Salons />);
  expect(await screen.findByText('Salon Demo')).toBeTruthy();
  await fireEvent.press(screen.getByLabelText(en.salons.list));
  await fireEvent.press(await screen.findByLabelText(`${en.search.where}: ${en.salons.allCities}`));
  await fireEvent.press(await screen.findByText('Tuzla'));
  expect(await screen.findByText('Salon Tuzla')).toBeTruthy();
  expect(listSalons).toHaveBeenCalledWith('Tuzla');
});

test('an empty result shows the empty message', async () => {
  (listSalons as jest.Mock).mockResolvedValue([]);
  await wrap(<Salons />);
  expect(await screen.findByText(en.salons.empty)).toBeTruthy();
});

test('typing on the map lists matches under the search bar, and picking one opens it', async () => {
  (listSalons as jest.Mock).mockResolvedValue([
    { ...summary('a', 'Salon Demo', 'Sarajevo'), latitude: 43.8, longitude: 18.4 },
    { ...summary('b', 'Studio Iris', 'Sarajevo'), latitude: 43.9, longitude: 18.3 },
  ]);
  await wrap(<Salons />);
  await screen.findByText('Studio Iris');
  await fireEvent.changeText(screen.getByLabelText(en.salons.search), 'demo');
  expect(screen.queryByText('Studio Iris')).toBeNull();
  // The result under the bar comes before the card at the bottom.
  await fireEvent.press(screen.getAllByText('Salon Demo')[0]);
  expect(screen.getByText(en.salons.view)).toBeTruthy();
  expect(screen.getByLabelText(en.salons.search).props.value).toBe('');
});

test('the salon page lists services with price/duration and Book opens the flow', async () => {
  (getSalon as jest.Mock).mockResolvedValue({
    ...summary('sal1', 'Salon Demo', 'Sarajevo'),
    description: 'Nice',
    phone: '061',
    photos: [],
    staff: [{ id: 'st1', name: 'Amra', photoUrl: null, serviceIds: ['sv1'] }],
    services: [{ id: 'sv1', name: 'Cut', price: 20, minutes: 45 }],
  });
  await wrap(<SalonPage />);
  expect(await screen.findByText('Cut')).toBeTruthy();
  expect(screen.getByText(/20,00 KM/)).toBeTruthy();
  expect(screen.getByText('Amra')).toBeTruthy();
  await fireEvent.press(screen.getByText(en.salons.book));
  await waitFor(() =>
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/book/[salonId]',
      params: { salonId: 'sal1', serviceId: 'sv1', at: expect.any(String) },
    }),
  );
});
