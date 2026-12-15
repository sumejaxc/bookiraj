import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Alert } from 'react-native';

import Book from '../app/(client)/book/[salonId]';
import { createBooking, getAvailableSlots, setBookingNote } from '../src/api/booking';
import { getSalon } from '../src/api/salons';
import { clearDraft, peekDraft, saveDraft } from '../src/features/booking/draft';
import { initI18n } from '../src/lib/i18n';
import en from '../src/locales/en.json';

const mockPush = jest.fn();
const mockReplace = jest.fn();
const mockBack = jest.fn();
const mockDismissAll = jest.fn();
jest.mock('../src/lib/supabase', () => ({ supabase: {} }));
jest.mock('../src/api/salons', () => ({ getSalon: jest.fn() }));
jest.mock('../src/api/booking', () => ({
  getAvailableSlots: jest.fn(),
  createBooking: jest.fn(),
  setBookingNote: jest.fn(async () => {}),
  // Every day is free; the calendar shows the first month.
  getFreeDays: jest.fn(async ({ from, days }: { from: string; days: number }) =>
    require('../src/lib/time').nextDates(from, days).map((day: string) => ({ day, free: 8 })),
  ),
}));
jest.mock('../src/features/auth/useSession', () => ({
  useSession: () => ({ session: { user: { id: 'u1' } }, loading: false }),
}));
let mockParams: Record<string, string> = {};
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, replace: mockReplace, back: mockBack, canGoBack: () => true, canDismiss: () => true, dismissAll: mockDismissAll }),
  useFocusEffect: () => {},
  useLocalSearchParams: () => mockParams,
}));

beforeAll(() => initI18n('en'));
// The "are you sure" prompt, answered with yes unless a test says otherwise.
const sayYes: typeof Alert.alert = (_title, _body, buttons) => buttons?.find((b) => b.style !== 'cancel')?.onPress?.();
beforeEach(() => jest.spyOn(Alert, 'alert').mockImplementation(sayYes));
beforeEach(() => {
  jest.clearAllMocks();
  mockParams = { salonId: 'sal1', serviceId: 'colour' };
  (getSalon as jest.Mock).mockResolvedValue({
    id: 'sal1',
    name: 'Salon Demo',
    city: 'Sarajevo',
    address: null,
    coverPhotoUrl: null,
    description: null,
    phone: '061 123 456',
    photos: [],
    bookingHorizonDays: 30,
    staff: [
      { id: 'st1', name: 'Amra', photoUrl: null, serviceIds: ['colour', 'cut'] },
      { id: 'st2', name: 'Belma', photoUrl: null, serviceIds: ['cut'] },
    ],
    services: [
      { id: 'colour', name: 'Colouring', price: 70, minutes: 90 },
      { id: 'cut', name: 'Haircut', price: 30, minutes: 30 },
    ],
  });
  (getAvailableSlots as jest.Mock).mockResolvedValue([
    { staffId: 'st1', startsAt: '2027-03-01T08:00:00Z' },
  ]);
});

const wrap = (ui: React.ReactElement) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } })}>
      {ui}
    </QueryClientProvider>,
  );

async function walkToConfirm(note = '') {
  await wrap(<Book />);
  expect(await screen.findByText('Colouring')).toBeTruthy();
  await fireEvent.press(screen.getByText('Haircut'));
  expect(screen.getByText(/100,00 KM/)).toBeTruthy();
  await fireEvent.press(screen.getByText(en.booking.next));
  // Only hairdressers who do all chosen services are offered.
  expect(await screen.findByText(en.booking.anyone)).toBeTruthy();
  expect(screen.getByText('Amra')).toBeTruthy();
  expect(screen.queryByText('Belma')).toBeNull();
  await fireEvent.press(screen.getByText(en.booking.anyone));
  await fireEvent.press(screen.getAllByTestId(/^day-/)[0]);
  await fireEvent.press(await screen.findByLabelText('09:00 Amra'));
  // The note has its own screen, just before confirming.
  if (note) await fireEvent.changeText(screen.getByLabelText(en.booking.noteTitle), note);
  await fireEvent.press(screen.getByText(note ? en.booking.next : en.booking.skipNote));
  expect(await screen.findByText(en.booking.confirm)).toBeTruthy();
}

test('a success shows the confirmation with the total for colouring + haircut', async () => {
  (createBooking as jest.Mock).mockResolvedValue('b1');
  await walkToConfirm();
  expect(getAvailableSlots).toHaveBeenCalledWith(
    expect.objectContaining({ salonId: 'sal1', serviceIds: ['colour', 'cut'], staffId: undefined }),
  );
  await fireEvent.press(screen.getByText(en.booking.confirm));
  expect(await screen.findByText(en.booking.booked)).toBeTruthy();
  expect(screen.getByText(/100,00 KM/)).toBeTruthy();
  expect(createBooking).toHaveBeenCalledWith({
    salonId: 'sal1',
    staffId: 'st1',
    serviceIds: ['colour', 'cut'],
    startsAt: '2027-03-01T08:00:00Z',
  });
});

test('slot_taken shows the message, refetches the times and returns to the Time step', async () => {
  (createBooking as jest.Mock).mockRejectedValue({ message: 'slot_taken' });
  await walkToConfirm();
  expect(getAvailableSlots).toHaveBeenCalledTimes(1);
  await fireEvent.press(screen.getByText(en.booking.confirm));
  expect(await screen.findByText(en.errors.slot_taken)).toBeTruthy();
  await waitFor(() => expect(getAvailableSlots).toHaveBeenCalledTimes(2));
  expect(screen.getByText(en.booking.pickTime)).toBeTruthy();
  expect(screen.queryByText(en.booking.booked)).toBeNull();
});

test('returning from sign-in with a saved draft opens Confirm, even on a second mount', async () => {
  saveDraft({
    salonId: 'sal1',
    serviceIds: ['colour', 'cut'],
    staff: 'any',
    date: '2027-03-01',
    slot: { staffId: 'st1', startsAt: '2027-03-01T08:00:00Z' },
  });
  mockParams = { salonId: 'sal1', serviceId: 'colour', resume: '1' };
  const first = await wrap(<Book />);
  expect(await screen.findByText(en.booking.confirm)).toBeTruthy();
  expect(screen.getByText(/100,00 KM/)).toBeTruthy();
  expect(screen.getByText('Amra')).toBeTruthy();
  await first.unmount();

  // A second navigation to the same target mounts a fresh screen: still Confirm.
  await wrap(<Book />);
  expect(await screen.findByText(en.booking.confirm)).toBeTruthy();

  (createBooking as jest.Mock).mockResolvedValue('b1');
  await fireEvent.press(screen.getByText(en.booking.confirm));
  expect(await screen.findByText(en.booking.booked)).toBeTruthy();
  expect(peekDraft('sal1')).toBeNull();
  clearDraft();
});

test('back goes one step at a time, and leaves only from the first step', async () => {
  await walkToConfirm();
  const back = () => fireEvent.press(screen.getByLabelText(en.booking.back));
  await back();
  expect(screen.getByText(en.booking.noteHeading)).toBeTruthy();
  await back();
  expect(screen.getByText(en.booking.pickTime)).toBeTruthy();
  await back();
  expect(screen.getByText(en.booking.pickStaff)).toBeTruthy();
  await back();
  expect(screen.getByText(en.booking.services)).toBeTruthy();
  expect(mockBack).not.toHaveBeenCalled();
  await back();
  expect(mockBack).toHaveBeenCalledTimes(1);
});

test('a note for the salon is saved with the booking', async () => {
  (createBooking as jest.Mock).mockResolvedValue('b1');
  await walkToConfirm('short at the sides');
  expect(screen.getByText('short at the sides')).toBeTruthy();
  await fireEvent.press(screen.getByText(en.booking.confirm));
  expect(await screen.findByText(en.booking.booked)).toBeTruthy();
  expect(setBookingNote).toHaveBeenCalledWith('b1', 'short at the sides');
});

test('the close button asks first, and leaves only on yes', async () => {
  const ask = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  await walkToConfirm();
  await fireEvent.press(screen.getByLabelText(en.booking.close));
  expect(ask).toHaveBeenCalledWith(en.booking.exitTitle, en.booking.exitBody, expect.any(Array));
  expect(mockDismissAll).not.toHaveBeenCalled();
  ask.mock.calls[0][2]!.find((b) => b.text === en.booking.exitLeave)!.onPress!();
  expect(mockDismissAll).toHaveBeenCalledTimes(1);
});

test('answering no to "are you sure" books nothing', async () => {
  (Alert.alert as jest.Mock).mockImplementation(() => {});
  await walkToConfirm();
  await fireEvent.press(screen.getByText(en.booking.confirm));
  expect(Alert.alert).toHaveBeenCalledWith(en.booking.sureTitle, expect.stringContaining('100,00 KM'), expect.any(Array));
  expect(createBooking).not.toHaveBeenCalled();
});
