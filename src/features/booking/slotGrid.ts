import { localTime } from '../../lib/time';

export type Slot = { staffId: string; startsAt: string };
export type SlotRow = { time: string; startsAt: string; free: Record<string, boolean> };

// One row per start time (Sarajevo wall clock), with a free flag for each staff column.
export function toSlotRows(slots: Slot[], staffIds: string[]): SlotRow[] {
  const columns = new Set(staffIds);
  const rows = new Map<number, SlotRow>();
  for (const s of slots) {
    if (!columns.has(s.staffId)) continue;
    const key = Date.parse(s.startsAt);
    let row = rows.get(key);
    if (!row) {
      row = {
        time: localTime(s.startsAt),
        startsAt: s.startsAt,
        free: Object.fromEntries(staffIds.map((id) => [id, false])),
      };
      rows.set(key, row);
    }
    row.free[s.staffId] = true;
  }
  return [...rows.entries()].sort(([a], [b]) => a - b).map(([, r]) => r);
}
