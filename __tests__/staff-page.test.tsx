import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react-native';

import SalonPage from '../app/(client)/salon/[id]';
import StaffPage from '../app/(client)/staff/[id]';
import { getSalon, listStaffPhotos } from '../src/api/salons';
import { initI18n } from '../src/lib/i18n';
import en from '../src/locales/en.json';

const mockPush = jest.fn();
jest.mock('../src/lib/supabase', () => ({ supabase: {} }));
jest.mock('../src/api/salons', () => ({ getSalon: jest.fn(), listStaffPhotos: jest.fn() }));
jest.mock('../src/features/auth/useSession', () => ({ useSession: () => ({ session: null, loading: false }) }));
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn(), canGoBack: () => true }),
  useLocalSearchParams: () => ({ id: 'st1', salonId: 'sal1' }),
}));

beforeAll(() => initI18n('en'));
beforeEach(() => {
  (listStaffPhotos as jest.Mock).mockResolvedValue([]);
  (getSalon as jest.Mock).mockResolvedValue({
    id: 'sal1',
    name: 'Salon Demo',
    photos: [],
    services: [],
    staff: [{ id: 'st1', name: 'Amra', photoUrl: null, serviceIds: [], rating: 5 }],
    reviews: [
      { id: 'r1', author: 'Ben', rating: 4, comment: 'Clean salon', staffName: 'Amra', staffId: 'st1', staffRating: 5, staffComment: 'Great with curls', createdAt: '2027-01-01T10:00:00Z' },
    ],
  });
});

const wrap = (ui: React.ReactElement) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } })}>
      {ui}
    </QueryClientProvider>,
  );

test('the salon page shows only what was said about the salon, and a hairdresser opens their page', async () => {
  await wrap(<SalonPage />);
  expect(await screen.findByText('Clean salon')).toBeTruthy();
  expect(screen.queryByText('Great with curls')).toBeNull();
  await fireEvent.press(screen.getByLabelText('Amra'));
  expect(mockPush).toHaveBeenCalledWith({ pathname: '/staff/[id]', params: { id: 'st1', salonId: 'sal1' } });
});

test('the hairdresser page shows their own reviews and books them', async () => {
  await wrap(<StaffPage />);
  expect(await screen.findByText('Great with curls')).toBeTruthy();
  expect(screen.queryByText('Clean salon')).toBeNull();
  await fireEvent.press(screen.getByText(en.staff.book.replace('{{name}}', 'Amra')));
  expect(mockPush).toHaveBeenCalledWith({ pathname: '/book/[salonId]', params: { salonId: 'sal1', staffId: 'st1', at: expect.any(String) } });
});
