import { toSlotRows } from '../src/features/booking/slotGrid';
import { localDate, localTime } from '../src/lib/time';

test('toSlotRows builds one row per start time with who is free, sorted', () => {
  expect(
    toSlotRows(
      [
        { staffId: 'b', startsAt: '2027-03-01T08:45:00Z' },
        { staffId: 'a', startsAt: '2027-03-01T08:00:00Z' },
        { staffId: 'b', startsAt: '2027-03-01T08:00:00Z' },
      ],
      ['a', 'b'],
    ),
  ).toEqual([
    { time: '09:00', startsAt: '2027-03-01T08:00:00Z', free: { a: true, b: true } },
    { time: '09:45', startsAt: '2027-03-01T08:45:00Z', free: { a: false, b: true } },
  ]);
});

test('toSlotRows ignores staff outside the given columns', () => {
  expect(toSlotRows([{ staffId: 'x', startsAt: '2027-03-01T08:00:00Z' }], ['a'])).toEqual([]);
});

test('localTime and localDate use Europe/Sarajevo, including the daylight-saving day', () => {
  expect(localTime('2027-03-01T08:00:00Z')).toBe('09:00');
  expect(localTime('2027-03-28T08:00:00Z')).toBe('10:00');
  expect(localDate('2027-03-28T23:30:00Z')).toBe('2027-03-29');
  expect(localTime('2027-03-01T08:00:00+00:00')).toBe('09:00');
});
