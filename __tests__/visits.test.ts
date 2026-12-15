import { numberVisits, type CalendarBooking } from '../src/api/calendar';

jest.mock('../src/lib/supabase', () => ({ supabase: {} }));

const booking = (id: string, clientId: string, startsAt: string, status: 'confirmed' | 'cancelled' = 'confirmed') =>
  ({ id, clientId, startsAt, status }) as CalendarBooking;

test('each appointment is numbered by the ones the client had before it', () => {
  const day = [
    booking('a', 'amina', '2027-03-01T08:00:00Z'),
    booking('b', 'amina', '2027-03-01T12:00:00Z'),
    booking('c', 'new', '2027-03-01T09:00:00Z'),
    booking('d', 'amina', '2027-03-01T14:00:00Z', 'cancelled'),
  ];
  const history = [
    { clientId: 'amina', startsAt: '2027-02-01T08:00:00Z' },
    { clientId: 'amina', startsAt: '2027-03-01T08:00:00Z' },
    { clientId: 'amina', startsAt: '2027-03-01T12:00:00Z' },
    { clientId: 'new', startsAt: '2027-03-01T09:00:00Z' },
  ];
  expect(numberVisits(day, history).map((b) => b.visit)).toEqual([2, 3, 1, undefined]);
});
