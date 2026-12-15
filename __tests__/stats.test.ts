jest.mock('../src/lib/supabase', () => ({ supabase: {} }));

import { changePct, periodRanges, totalsOf } from '../src/api/stats';
import { localDate } from '../src/lib/time';

test('a week is Monday to Monday, and the one before it is the week before', () => {
  const r = periodRanges('week', '2026-12-16'); // a Wednesday
  expect([localDate(r.from), localDate(r.to), localDate(r.prevFrom), localDate(r.prevTo)]).toEqual(['2026-12-14', '2026-12-21', '2026-12-07', '2026-12-14']);
});

test('a month is compared with the month before, three months with the three before', () => {
  const m = periodRanges('month', '2026-12-16');
  expect([localDate(m.from), localDate(m.to), localDate(m.prevFrom)]).toEqual(['2026-12-01', '2027-01-01', '2026-11-01']);
  const q = periodRanges('quarter', '2026-12-16');
  expect([localDate(q.from), localDate(q.to), localDate(q.prevFrom), localDate(q.prevTo)]).toEqual(['2026-10-01', '2027-01-01', '2026-07-01', '2026-10-01']);
});

test('the change is a percentage, or nothing when there is nothing to compare with', () => {
  expect(changePct(150, 100)).toBe(50);
  expect(changePct(50, 100)).toBe(-50);
  expect(changePct(100, 100)).toBe(0);
  expect(changePct(10, 0)).toBeNull();
});

test('totals add up the rows', () => {
  const rows = [
    { staff_id: 'a', staff_name: 'A', weekday: 1, bookings: 2, income: 40, cancelled: 1 },
    { staff_id: 'b', staff_name: 'B', weekday: 2, bookings: 3, income: '25.5' as unknown as number, cancelled: 0 },
  ];
  expect(totalsOf(rows, 4)).toEqual({ bookings: 5, income: 65.5, cancelled: 1, newClients: 4 });
});
