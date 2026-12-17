import { withBreak } from '../src/features/setup/hoursBreak';

test('a break is cut out of the working hours', () => {
  const rows = [
    { weekday: 1, start: '09:00', end: '17:00' },
    { weekday: 2, start: '09:00', end: '12:00' },
    { weekday: 3, start: '12:15', end: '12:45' },
    { weekday: 4, start: '11:30', end: '14:00' },
  ];
  expect(withBreak(rows, '12:00', '13:00')).toEqual([
    { weekday: 1, start: '09:00', end: '12:00' },
    { weekday: 1, start: '13:00', end: '17:00' },
    { weekday: 2, start: '09:00', end: '12:00' },
    { weekday: 4, start: '11:30', end: '12:00' },
    { weekday: 4, start: '13:00', end: '14:00' },
  ]);
});
