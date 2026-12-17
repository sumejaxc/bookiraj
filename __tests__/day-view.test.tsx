import { render, screen } from '@testing-library/react-native';

import type { CalendarBooking } from '../src/api/calendar';
import { DayView } from '../src/features/calendar/DayView';
import { initI18n } from '../src/lib/i18n';
import en from '../src/locales/en.json';

jest.mock('../src/lib/supabase', () => ({ supabase: {} }));

const booking: CalendarBooking = {
  id: 'b1',
  staffId: 'amra',
  clientName: 'Ana Hodzic',
  clientPhone: '+38761123456',
  services: ['Colouring'],
  serviceIds: ['colour'],
  startsAt: '2027-03-01T08:00:00.000Z',
  endsAt: '2027-03-01T09:20:00.000Z',
  busy: [
    { start: '2027-03-01T08:00:00.000Z', end: '2027-03-01T08:30:00.000Z' },
    { start: '2027-03-01T09:00:00.000Z', end: '2027-03-01T09:20:00.000Z' },
  ],
  source: 'manual',
  status: 'confirmed',
  total: 80,
  visit: 3,
};

const column = (date: string) => ({ id: `amra|${date}`, staffId: 'amra', date, title: 'Amra', color: '#4e2a6e' });
const view = (date: string) => (
  <DayView bookings={[booking]} columns={[column(date)]} onPressEmpty={jest.fn()} onPressBooking={jest.fn()} />
);

beforeAll(() => initI18n('en'));
// 22:19 in Sarajevo: after the usual end of the calendar day.
beforeEach(() => jest.useFakeTimers({ now: new Date('2027-03-01T21:19:00.000Z') }));
afterEach(() => jest.useRealTimers());

test('a card shows time range, name and service, without price or visit count', async () => {
  await render(view('2027-03-01'));
  expect(screen.getByText('Ana H.')).toBeTruthy();
  expect(screen.getByText('09:00 – 10:20')).toBeTruthy();
  expect(screen.getByText('Colouring')).toBeTruthy();
  expect(screen.queryByText('80,00 KM')).toBeNull();
  expect(screen.queryByText('3×')).toBeNull();
});

test('the time now is marked on today, also late in the evening, and not on other days', async () => {
  const { rerender } = await render(view('2027-03-01'));
  expect(screen.getByText('22:19')).toBeTruthy();
  await rerender(view('2027-03-02'));
  expect(screen.queryByText('22:19')).toBeNull();
});

test('a no-show is marked on its card', async () => {
  await render(
    <DayView bookings={[{ ...booking, noShow: true }]} columns={[column('2027-03-01')]} onPressEmpty={jest.fn()} onPressBooking={jest.fn()} />,
  );
  expect(screen.getByText(en.calendar.noShow)).toBeTruthy();
});

test('three days of one hairdresser: each day shows its own visits, and the time now only on today', async () => {
  const days = ['2027-03-01', '2027-03-02', '2027-03-03'];
  const other = { ...booking, id: 'b2', clientName: 'Mia Kovac', startsAt: '2027-03-02T08:00:00.000Z', endsAt: '2027-03-02T09:00:00.000Z', busy: [{ start: '2027-03-02T08:00:00.000Z', end: '2027-03-02T09:00:00.000Z' }], services: ['Cut'] };
  await render(
    <DayView bookings={[booking, other]} columns={days.map((d) => ({ ...column(d), title: d.slice(8) }))} onPressEmpty={jest.fn()} onPressBooking={jest.fn()} />,
  );
  expect(screen.getByText('Ana H.')).toBeTruthy();
  expect(screen.getByText('Mia K.')).toBeTruthy();
  expect(screen.getAllByText('22:19')).toHaveLength(1);
});
