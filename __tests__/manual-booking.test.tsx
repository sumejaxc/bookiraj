import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react-native';

import NewBooking from '../app/(salon)/booking/new';
import { createManualBooking } from '../src/api/calendar';
import { getSalon } from '../src/api/salons';
import { initI18n } from '../src/lib/i18n';
import en from '../src/locales/en.json';

const mockNavigate = jest.fn();
jest.mock('../src/lib/supabase', () => ({ supabase: {} }));
jest.mock('../src/api/salons', () => ({ getSalon: jest.fn() }));
jest.mock('../src/api/calendar', () => ({ createManualBooking: jest.fn() }));
jest.mock('../src/features/mode/useMode', () => ({ useMode: () => ({ salonId: 'sal1' }) }));
let mockParams: Record<string, string> = {};
jest.mock('expo-router', () => ({
  useRouter: () => ({ navigate: mockNavigate }),
  useLocalSearchParams: () => mockParams,
}));

beforeAll(() => initI18n('en'));
beforeEach(() => {
  jest.clearAllMocks();
  // Opened by tapping Amra's column at 10:00 local on 2027-03-01.
  mockParams = { staffId: 'st1', date: '2027-03-01', time: '10:00', at: '1' };
  (getSalon as jest.Mock).mockResolvedValue({
    id: 'sal1',
    name: 'Salon Demo',
    staff: [
      { id: 'st1', name: 'Amra', photoUrl: null, serviceIds: ['colour', 'cut'] },
      { id: 'st2', name: 'Belma', photoUrl: null, serviceIds: ['cut'] },
    ],
    services: [
      { id: 'colour', name: 'Colouring', price: 70, minutes: 90 },
      { id: 'cut', name: 'Haircut', price: 30, minutes: 30 },
    ],
  });
});

const wrap = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } })}>
      <NewBooking />
    </QueryClientProvider>,
  );

async function fill({ name = 'Lejla', phone = '061 123 456' } = {}) {
  await wrap();
  await fireEvent.press(await screen.findByText('Colouring'));
  await fireEvent.changeText(screen.getByLabelText(en.booking.clientName), name);
  await fireEvent.changeText(screen.getByLabelText(en.booking.clientPhone), phone);
}

test('the form is prefilled with the tapped hairdresser and time', async () => {
  await wrap();
  expect(await screen.findByText('Colouring')).toBeTruthy();
  expect(screen.getByLabelText(en.booking.time).props.value).toBe('10:00');
  expect(screen.getByRole('button', { name: 'Amra', selected: true })).toBeTruthy();
});

test('an empty phone shows phoneRequired and does not call the API', async () => {
  await fill({ phone: '  ' });
  await fireEvent.press(screen.getByText(en.booking.save));
  expect(await screen.findByText(en.booking.phoneRequired)).toBeTruthy();
  expect(createManualBooking).not.toHaveBeenCalled();
});

test('an empty client name shows nameRequired and does not call the API', async () => {
  await fill({ name: ' ' });
  await fireEvent.press(screen.getByText(en.booking.save));
  expect(await screen.findByText(en.booking.nameRequired)).toBeTruthy();
  expect(createManualBooking).not.toHaveBeenCalled();
});

test('slot_taken from the API shows the translated message', async () => {
  (createManualBooking as jest.Mock).mockRejectedValue({ message: 'slot_taken' });
  await fill();
  await fireEvent.press(screen.getByText(en.booking.save));
  expect(await screen.findByText(en.errors.slot_taken)).toBeTruthy();
  expect(mockNavigate).not.toHaveBeenCalled();
});

test('invalid_phone from the API shows the translated message', async () => {
  (createManualBooking as jest.Mock).mockRejectedValue({ message: 'invalid_phone' });
  await fill({ phone: '12' });
  await fireEvent.press(screen.getByText(en.booking.save));
  expect(await screen.findByText(en.errors.invalid_phone)).toBeTruthy();
});

test('a valid form creates the booking at the Sarajevo time and returns to the calendar', async () => {
  (createManualBooking as jest.Mock).mockResolvedValue('b1');
  await fill();
  await fireEvent.press(screen.getByText(en.booking.save));
  expect(createManualBooking).toHaveBeenCalledWith({
    salonId: 'sal1',
    staffId: 'st1',
    serviceIds: ['colour'],
    startsAt: '2027-03-01T09:00:00.000Z',
    clientName: 'Lejla',
    clientPhone: '061 123 456',
  });
  expect(mockNavigate).toHaveBeenCalledWith('/(salon)/calendar');
});
