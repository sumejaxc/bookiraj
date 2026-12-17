import { fromMinutes, toMinutes } from '../../lib/time';

type Row = { weekday: number; start: string; end: string };

// Working hours with a break cut out of them: a stretch that crosses the break is split in two,
// one inside it is dropped. Times are 'HH:mm'.
export function withBreak(rows: Row[], from: string, to: string): Row[] {
  const a = toMinutes(from);
  const b = toMinutes(to);
  return rows.flatMap((r) => {
    const s = toMinutes(r.start);
    const e = toMinutes(r.end);
    if (e <= a || s >= b) return [r];
    return [
      ...(s < a ? [{ weekday: r.weekday, start: r.start, end: fromMinutes(a) }] : []),
      ...(e > b ? [{ weekday: r.weekday, start: fromMinutes(b), end: r.end }] : []),
    ];
  });
}
