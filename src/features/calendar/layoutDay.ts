import type { CalendarBooking } from '../../api/calendar';
import { fromMinutes, localDate, toMinutes, zonedIso } from '../../lib/time';
import type { Slot } from '../booking/slotGrid';

// The calendar's visible day and tap/move grid (Sarajevo wall clock). Wider
// than usual opening hours, since staff may book or move outside them.
export const DAY_START = '07:00';
export const DAY_END = '22:00';
export const STEP_MINUTES = 15;

export type Block = { bookingId: string; top: number; height: number; kind: 'busy' | 'wait' };
export type Column = { staffId: string; blocks: Block[] };

const ms = (iso: string) => Date.parse(iso);

// One column per hairdresser. Busy stretches are solid blocks; the gaps between
// them (waiting time, e.g. while colour sets) are lighter 'wait' blocks.
// Positions are minutes after `dayStart` (Sarajevo wall clock) × pxPerMinute,
// clipped to dayStart–dayEnd.
export function layoutDay(
  bookings: CalendarBooking[],
  staffIds: string[],
  dayStart: string,
  dayEnd: string,
  pxPerMinute: number,
): Column[] {
  const visible = toMinutes(dayEnd) - toMinutes(dayStart);
  return staffIds.map((staffId) => ({
    staffId,
    blocks: bookings
      .filter((b) => b.staffId === staffId && b.status !== 'cancelled')
      .flatMap((b) => {
        const origin = ms(zonedIso(localDate(b.startsAt), dayStart));
        const at = (iso: string) => (ms(iso) - origin) / 60_000;
        const parts: { start: string; end: string; kind: Block['kind'] }[] = [];
        b.busy.forEach((p, i) => {
          if (i > 0 && ms(b.busy[i - 1].end) < ms(p.start)) {
            parts.push({ start: b.busy[i - 1].end, end: p.start, kind: 'wait' });
          }
          parts.push({ ...p, kind: 'busy' });
        });
        return parts.flatMap((p) => {
          const top = Math.max(0, at(p.start));
          const bottom = Math.min(visible, at(p.end));
          return bottom > top
            ? [{ bookingId: b.id, top: top * pxPerMinute, height: (bottom - top) * pxPerMinute, kind: p.kind }]
            : [];
        });
      }),
  }));
}

// Free starts on `date` for moving `booking` (same services, so the same busy
// shape shifted in time) to any of `staffIds`. Like the server's move check,
// only overlap with other bookings counts: opening hours do not, so every step
// from dayStart whose whole booking ends by dayEnd is a candidate.
export function moveSlots(
  booking: CalendarBooking,
  dayBookings: CalendarBooking[],
  staffIds: string[],
  date: string,
  dayStart: string,
  dayEnd: string,
  stepMinutes: number,
): Slot[] {
  const t0 = ms(booking.startsAt);
  const shape = booking.busy.map((p) => ({ lo: ms(p.start) - t0, hi: ms(p.end) - t0 }));
  const span = Math.max(ms(booking.endsAt) - t0, ...shape.map((p) => p.hi));
  const others = dayBookings.filter((b) => b.id !== booking.id && b.status !== 'cancelled');
  const windowEnd = ms(zonedIso(date, dayEnd));
  const out: Slot[] = [];
  for (let m = toMinutes(dayStart); m < toMinutes(dayEnd); m += stepMinutes) {
    const start = ms(zonedIso(date, fromMinutes(m)));
    if (start + span > windowEnd) break;
    for (const staffId of staffIds) {
      const taken = others
        .filter((b) => b.staffId === staffId)
        .some((b) => b.busy.some((p) => shape.some((s) => start + s.lo < ms(p.end) && ms(p.start) < start + s.hi)));
      if (!taken) out.push({ staffId, startsAt: new Date(start).toISOString() });
    }
  }
  return out;
}
