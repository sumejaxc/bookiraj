import { hourTimes, pickHour, presetOf, PRESETS } from '../src/features/search/search';

test('tap, stretch, start over', () => {
  const one = pickHour(null, 14);
  expect(one).toEqual({ from: 14, to: 14 });
  const range = pickHour(one, 10);
  expect(range).toEqual({ from: 10, to: 14 });
  expect(pickHour(range, 16)).toEqual({ from: 16, to: 16 });
  expect(pickHour(one, 14)).toBeNull();
});

test('hours become start times', () => {
  expect(hourTimes({ from: 9, to: 11 })).toEqual(['09:00', '11:59']);
  expect(hourTimes(null)).toEqual(['00:00', '23:59']);
  expect(presetOf(PRESETS.afternoon)).toBe('afternoon');
});
