import type { CalendarBooking } from '../src/api/calendar';
import { layoutDay, moveSlots } from '../src/features/calendar/layoutDay';

// 2027-03-01 is winter time in Sarajevo (UTC+1): 09:00Z is 10:00 local.
const colouring = (over: Partial<CalendarBooking> = {}): CalendarBooking => ({
  id: 'b1',
  staffId: 'amra',
  clientName: 'Lejla',
  clientPhone: '+38761123456',
  services: ['Colouring'],
  serviceIds: ['colour'],
  startsAt: '2027-03-01T09:00:00.000Z',
  endsAt: '2027-03-01T10:20:00.000Z',
  busy: [
    { start: '2027-03-01T09:00:00.000Z', end: '2027-03-01T09:30:00.000Z' },
    { start: '2027-03-01T10:00:00.000Z', end: '2027-03-01T10:20:00.000Z' },
  ],
  source: 'manual',
  status: 'confirmed',
  ...over,
});

test('a colouring at 10:00 draws busy, wait, busy in its hairdresser column', () => {
  expect(layoutDay([colouring()], ['amra', 'belma'], '09:00', '20:00', 1)).toEqual([
    {
      staffId: 'amra',
      blocks: [
        { bookingId: 'b1', top: 60, height: 30, kind: 'busy' },
        { bookingId: 'b1', top: 90, height: 30, kind: 'wait' },
        { bookingId: 'b1', top: 120, height: 20, kind: 'busy' },
      ],
    },
    { staffId: 'belma', blocks: [] },
  ]);
});

test('pxPerMinute scales the blocks', () => {
  const [amra] = layoutDay([colouring()], ['amra'], '09:00', '20:00', 2);
  expect(amra.blocks[0]).toEqual({ bookingId: 'b1', top: 120, height: 60, kind: 'busy' });
});

test('cancelled bookings produce no blocks', () => {
  expect(layoutDay([colouring({ status: 'cancelled' })], ['amra'], '09:00', '20:00', 1)).toEqual([
    { staffId: 'amra', blocks: [] },
  ]);
});

test('blocks are clipped to the visible day', () => {
  const [amra] = layoutDay([colouring()], ['amra'], '10:15', '11:10', 1);
  expect(amra.blocks).toEqual([
    { bookingId: 'b1', top: 0, height: 15, kind: 'busy' },
    { bookingId: 'b1', top: 15, height: 30, kind: 'wait' },
    { bookingId: 'b1', top: 45, height: 10, kind: 'busy' },
  ]);
});

test('moveSlots offers any free start in the day window, ignoring the booking itself', () => {
  const other = colouring({
    id: 'b2',
    startsAt: '2027-03-01T11:00:00.000Z',
    busy: [{ start: '2027-03-01T11:00:00.000Z', end: '2027-03-01T11:30:00.000Z' }],
  });
  const slots = moveSlots(colouring(), [colouring(), other], ['amra'], '2027-03-01', '07:00', '14:00', 15);
  const times = slots.map((s) => s.startsAt);
  // 07:00 local is outside any opening hours but still offered.
  expect(times[0]).toBe('2027-03-01T06:00:00.000Z');
  // Its own current time is free (the booking does not block itself).
  expect(times).toContain('2027-03-01T09:00:00.000Z');
  // A start whose busy stretches overlap b2 (12:00–12:30 local) is not offered.
  expect(times).not.toContain('2027-03-01T10:45:00.000Z'); // busy 11:45–12:15 local
  expect(times).not.toContain('2027-03-01T10:00:00.000Z'); // second busy 12:00–12:20 local
  expect(times).toContain('2027-03-01T10:30:00.000Z'); // 11:30–12:00 then wait over b2, 12:30–12:50
  // The whole booking must end within the window (14:00 local = 13:00Z): last start 12:40 local → step 12:30.
  expect(times[times.length - 1]).toBe('2027-03-01T11:30:00.000Z');
});

test('on the spring-forward day the window keeps wall-clock times', () => {
  // 2027-03-28: clocks go 02:00 → 03:00; 09:00 local is 07:00Z (UTC+2).
  const b = colouring({ startsAt: '2027-03-28T08:00:00.000Z', busy: [{ start: '2027-03-28T08:00:00.000Z', end: '2027-03-28T08:30:00.000Z' }] });
  const [col] = layoutDay([b], ['amra'], '09:00', '20:00', 1);
  expect(col.blocks[0]).toMatchObject({ top: 60, height: 30 });
  const slots = moveSlots(b, [b], ['amra'], '2027-03-28', '09:00', '10:00', 15);
  expect(slots[0].startsAt).toBe('2027-03-28T07:00:00.000Z');
});
