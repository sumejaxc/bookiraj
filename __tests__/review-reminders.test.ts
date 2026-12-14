import type { MyBooking } from '../src/api/booking';
import { reminders } from '../src/features/notifications/reviewReminders';

const booking = (patch: Partial<MyBooking>) =>
  ({ id: 'b1', salonName: 'Lana', staffName: 'Ema', status: 'confirmed', reviewed: false, endsAt: '2027-03-01T10:00:00Z', ...patch }) as MyBooking;
const now = Date.parse('2027-03-01T08:00:00Z');

test('a reminder comes one hour after the appointment ends', () => {
  expect(reminders([booking({})], now)).toEqual([{ id: 'review-b1', at: Date.parse('2027-03-01T11:00:00Z'), salon: 'Lana', staff: 'Ema' }]);
});

test('none for cancelled, reviewed or long past visits', () => {
  expect(reminders([booking({ status: 'cancelled' }), booking({ reviewed: true }), booking({ endsAt: '2027-02-01T10:00:00Z' })], now)).toEqual([]);
});
