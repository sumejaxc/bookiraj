// A booking waiting at the Confirm step while the client signs in. Reading is
// non-destructive so a remounted booking screen still finds it; it is cleared
// when a booking succeeds or a fresh flow starts.
export type BookingDraft = {
  salonId: string;
  serviceIds: string[];
  staff: string; // staff id or 'any'
  date: string;
  slot: { staffId: string; startsAt: string };
  note?: string;
};

let draft: BookingDraft | null = null;

export const saveDraft = (d: BookingDraft) => {
  draft = d;
};
export const peekDraft = (salonId: string): BookingDraft | null =>
  draft && draft.salonId === salonId ? draft : null;
export const clearDraft = () => {
  draft = null;
};
