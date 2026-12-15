jest.mock('../src/lib/supabase', () => ({ supabase: {} }));

import { parsePeriod } from '../src/api/timeOff';

test('a Postgres range becomes two instants', () => {
  expect(parsePeriod('["2027-01-04 08:00:00+00","2027-01-04 12:00:00+00")')).toEqual({
    from: '2027-01-04T08:00:00+00:00',
    to: '2027-01-04T12:00:00+00:00',
  });
});

test('something that is not a range is ignored', () => {
  expect(parsePeriod('empty')).toBeNull();
});

import { monthWeeks, shiftMonth } from '../src/lib/time';

test('shifting by months keeps the day, or the last day of a shorter month', () => {
  expect(shiftMonth('2026-12-15', 1)).toBe('2027-01-15');
  expect(shiftMonth('2027-01-31', 1)).toBe('2027-02-28');
  expect(shiftMonth('2027-03-10', -3)).toBe('2026-12-10');
});

test('a month grid is whole Monday-first weeks covering the month', () => {
  const weeks = monthWeeks('2026-12-15'); // 1 Dec 2026 is a Tuesday
  expect(weeks[0][0]).toBe('2026-11-30');
  expect(weeks[weeks.length - 1][6]).toBe('2027-01-03');
  expect(weeks.every((w) => w.length === 7)).toBe(true);
});
