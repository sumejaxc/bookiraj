import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react-native';

import Bookings from '../app/(client)/(tabs)/bookings';
import { myBookings, toMyBooking } from '../src/api/booking';
import { initI18n } from '../src/lib/i18n';
import en from '../src/locales/en.json';

const mockPush = jest.fn();
jest.mock('../src/lib/supabase', () => ({ supabase: {} }));
jest.mock('../src/api/booking', () => ({
  ...jest.requireActual('../src/api/booking'),
  myBookings: jest.fn(),
  cancelBooking: jest.fn(),
}));
jest.mock('../src/features/auth/useSession', () => ({
  useSession: () => ({ session: { user: { id: 'u1' } }, loading: false }),
}));
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush }),
  Link: ({ children }: { children: React.ReactNode }) => {
    const { Text } = require('react-native');
    return <Text>{children}</Text>;
  },
}));

beforeAll(() => initI18n('en'));
beforeEach(() => jest.clearAllMocks());

const HOUR = 3_600_000;
const row = (startsAt: string, cutoff = 120) => ({
  id: 'b1',
  salon_id: 's1',
  staff_id: 'st1',
  starts_at: startsAt,
  status: 'confirmed',
  salons: { name: 'Salon Demo', phone: '061', cancel_cutoff_minutes: cutoff },
  staff: { display_name: 'Amra' },
  booking_services: [
    { position: 2, service_id: 'cut', services: { name: 'Haircut' } },
    { position: 1, service_id: 'colour', services: { name: 'Colouring' } },
  ],
});

test('toMyBooking orders services and computes canCancel from the salon cut-off', () => {
  const now = Date.parse('2027-03-01T08:00:00Z');
  const early = toMyBooking(row('2027-03-01T10:00:00Z'), now);
  expect(early.services).toEqual(['Colouring', 'Haircut']);
  expect(early.serviceIds).toEqual(['colour', 'cut']);
  expect(early.canCancel).toBe(true);
  expect(toMyBooking(row('2027-03-01T09:59:00Z'), now).canCancel).toBe(false);
  expect(toMyBooking({ ...row('2027-03-02T10:00:00Z'), status: 'cancelled' }, now).canCancel).toBe(false);
});

const booking = (id: string, offsetMs: number, canCancel: boolean) => ({
  id,
  salonId: 's1',
  salonName: `Salon ${id}`,
  salonPhone: '061 123 456',
  staffId: 'st1',
  staffName: 'Amra',
  serviceIds: ['colour', 'cut'],
  services: ['Colouring', 'Haircut'],
  startsAt: new Date(Date.now() + offsetMs).toISOString(),
  status: 'confirmed',
  canCancel,
});

test('upcoming shows Cancel or call-the-salon; past offers Book again with the same choices', async () => {
  (myBookings as jest.Mock).mockResolvedValue([
    booking('A', 48 * HOUR, true),
    booking('B', 1 * HOUR, false),
    booking('C', -48 * HOUR, false),
  ]);
  await render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } })}>
      <Bookings />
    </QueryClientProvider>,
  );
  expect((await screen.findAllByText('Salon A')).length).toBeGreaterThan(0);
  expect(screen.getByText(new RegExp(`^${en.bookings.upcoming} \\(\\d+\\)$`))).toBeTruthy();
  expect(screen.getByText(new RegExp(`^${en.bookings.past} \\(\\d+\\)$`))).toBeTruthy();
  expect(screen.getAllByText(en.bookings.cancel)).toHaveLength(1);
  expect(screen.getByText('To cancel, call the salon: 061 123 456')).toBeTruthy();
  // Past visits are one tap away.
  expect(screen.queryByText(en.bookings.bookAgain)).toBeNull();
  await fireEvent.press(screen.getByText(new RegExp(`^${en.bookings.past} \\(\\d+\\)$`)));
  await fireEvent.press(screen.getByText(en.bookings.bookAgain));
  expect(mockPush).toHaveBeenCalledWith({
    pathname: '/book/[salonId]',
    params: { salonId: 's1', serviceIds: 'colour,cut', staffId: 'st1', at: expect.any(String) },
  });
});

test('tapping an appointment opens its page', async () => {
  (myBookings as jest.Mock).mockResolvedValue([booking('A', 48 * HOUR, true)]);
  await render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } })}>
      <Bookings />
    </QueryClientProvider>,
  );
  await fireEvent.press(await screen.findByLabelText(`${en.bookings.details}: Salon A`));
  expect(mockPush).toHaveBeenCalledWith({ pathname: '/appointment/[id]', params: { id: 'A' } });
});

test('cancelled appointments are only under their own tab', async () => {
  (myBookings as jest.Mock).mockResolvedValue([
    booking('A', 48 * HOUR, true),
    { ...booking('X', 72 * HOUR, false), status: 'cancelled' },
  ]);
  await render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } })}>
      <Bookings />
    </QueryClientProvider>,
  );
  await screen.findByLabelText(`${en.bookings.details}: Salon A`);
  expect(screen.queryByText('Salon X')).toBeNull();
  await fireEvent.press(screen.getByText(new RegExp(`^${en.bookings.cancelledTab} \\(\\d+\\)$`)));
  expect(screen.getByText('Salon X')).toBeTruthy();
  expect(screen.queryByText('Salon A')).toBeNull();
});
