import type { CalendarBooking } from '../../api/calendar';
import { fromMinutes, localDate, toMinutes, zonedIso } from '../../lib/time';
import type { Slot } from '../booking/slotGrid';

// The calendar's visible day and tap/move grid (Sarajevo wall clock). Wider
// than usual opening hours, since staff may book or move outside them.
export const DAY_START = '07:00';
export const DAY_END = '22:00';
export const STEP_MINUTES = 15;

// One card per appointment. `waits` are the stretches inside it when the
// hairdresser is free (e.g. while colour sets), measured from the card's top.
// `nested` marks a card that starts inside an earlier one's wait.
// One card per appointment, from its first busy stretch to its last. `nested` marks a
// card that starts inside an earlier one.
export type Block = { bookingId: string; top: number; height: number; nested: boolean };
export type Column = { staffId: string; blocks: Block[] };

const ms = (iso: string) => Date.parse(iso);

// One column per hairdresser, cards in start order so a later one is drawn on
// top. Positions are minutes after `dayStart` (Sarajevo wall clock) ×
// pxPerMinute, clipped to dayStart–dayEnd.
export function layoutDay(
  bookings: CalendarBooking[],
  staffIds: string[],
  dayStart: string,
  dayEnd: string,
  pxPerMinute: number,
): Column[] {
  const visible = toMinutes(dayEnd) - toMinutes(dayStart);
  return staffIds.map((staffId) => {
    const blocks: Block[] = [];
    let reach = 0;
    bookings
      .filter((b) => b.staffId === staffId && b.status !== 'cancelled' && b.busy.length > 0)
      .sort((a, b) => ms(a.busy[0].start) - ms(b.busy[0].start))
      .forEach((b) => {
        const origin = ms(zonedIso(localDate(b.startsAt), dayStart));
        const at = (iso: string) => Math.min(visible, Math.max(0, (ms(iso) - origin) / 60_000));
        const top = at(b.busy[0].start);
        const bottom = at(b.busy[b.busy.length - 1].end);
        if (bottom <= top) return;
        blocks.push({ bookingId: b.id, top: top * pxPerMinute, height: (bottom - top) * pxPerMinute, nested: top < reach });
        reach = Math.max(reach, bottom);
      });
    return { staffId, blocks };
  });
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
