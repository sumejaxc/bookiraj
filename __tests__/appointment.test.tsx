import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react-native';

import Appointment from '../app/(client)/appointment/[id]';
import { myBookings, toMyBooking } from '../src/api/booking';
import { initI18n } from '../src/lib/i18n';
import en from '../src/locales/en.json';

jest.mock('../src/lib/supabase', () => ({
  supabase: { storage: { from: () => ({ getPublicUrl: (p: string) => ({ data: { publicUrl: p } }) }) } },
}));
jest.mock('../src/api/booking', () => ({ ...jest.requireActual('../src/api/booking'), myBookings: jest.fn() }));
jest.mock('../src/features/auth/useSession', () => ({ useSession: () => ({ session: { user: { id: 'u1' } } }) }));
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn(), back: jest.fn(), canGoBack: () => true }),
  useLocalSearchParams: () => ({ id: 'b1' }),
}));

beforeAll(() => initI18n('en'));

test('an appointment shows the worker, the salon and what was agreed', async () => {
  (myBookings as jest.Mock).mockResolvedValue([
    toMyBooking({
      id: 'b1', salon_id: 's1', staff_id: 'st1', starts_at: '2099-03-01T10:00:00Z', ends_at: '2099-03-01T11:00:00Z', status: 'confirmed',
      total_price: 36,
      salons: { name: 'Salon Demo', phone: '061', cancel_cutoff_minutes: 120, address: 'Ferhadija 1', city: 'Sarajevo' },
      staff: { display_name: 'Amra', active: true },
      booking_services: [
        { position: 1, service_id: 'cut', price: 25, services: { name: 'Haircut' } },
        { position: 2, service_id: 'dry', price: 15, services: { name: 'Blow-dry' } },
      ],
    }),
  ]);
  await render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } })}>
      <Appointment />
    </QueryClientProvider>,
  );
  expect(await screen.findByText('Amra')).toBeTruthy();
  expect(screen.getByText('Ferhadija 1, Sarajevo')).toBeTruthy();
  expect(screen.getByText('36,00 KM')).toBeTruthy();
  expect(screen.getByText('−4,00 KM')).toBeTruthy();
  expect(screen.getByText(en.bookings.cancel)).toBeTruthy();
});
