import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react-native';

import Discover from '../app/(client)/(tabs)/discover';
import { listDeals, listSalons } from '../src/api/salons';
import { initI18n } from '../src/lib/i18n';
import en from '../src/locales/en.json';

const mockPush = jest.fn();
jest.mock('../src/lib/supabase', () => ({ supabase: {} }));
jest.mock('../src/api/salons', () => ({ listDeals: jest.fn(), listSalons: jest.fn() }));
jest.mock('../src/features/auth/useSession', () => ({ useSession: () => ({ session: null, loading: false }) }));
jest.mock('../src/features/location/useLocation', () => ({ useLocation: () => ({ point: null, ask: jest.fn() }), distanceKm: jest.fn() }));
jest.mock('../src/lib/recent', () => ({ recentSalons: jest.fn().mockResolvedValue(['b']), rememberSalon: jest.fn() }));
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush, navigate: jest.fn() }) }));

beforeAll(() => initI18n('en'));

const salon = (id: string, name: string, rating: number | null, reviewCount = 0) => ({ id, name, city: 'Sarajevo', address: null, coverPhotoUrl: null, rating, reviewCount });

test('deals come first with what they save, and a tap opens the salon', async () => {
  (listDeals as jest.Mock).mockResolvedValue([
    { id: 'p1', name: 'Saving pack', price: 36, worth: 40, saving: 4, services: ['Cut', 'Dry'], salonId: 'a', salonName: 'Salon A', city: 'Sarajevo' },
  ]);
  (listSalons as jest.Mock).mockResolvedValue([salon('a', 'Salon A', 4.9, 10), salon('b', 'Salon B', null), salon('c', 'Salon C', 4.2, 3)]);
  await render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } })}>
      <Discover />
    </QueryClientProvider>,
  );
  expect(await screen.findByText(en.discover.best)).toBeTruthy();
  expect(screen.getByText('−4 KM')).toBeTruthy();
  // Unrated salons stay out of "top rated" but show among the ones you opened lately.
  expect(screen.getByText(en.discover.top)).toBeTruthy();
  expect(screen.getAllByText('Salon B')).toHaveLength(1);
  expect(screen.getByText('Salon C')).toBeTruthy();
  await fireEvent.press(screen.getByLabelText('Saving pack: Salon A'));
  expect(mockPush).toHaveBeenCalledWith({ pathname: '/salon/[id]', params: { id: 'a' } });
});
