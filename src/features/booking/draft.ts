// A booking waiting at the Confirm step while the client signs in.
export type BookingDraft = {
  salonId: string;
  serviceIds: string[];
  staff: string; // staff id or 'any'
  date: string;
  slot: { staffId: string; startsAt: string };
};

let draft: BookingDraft | null = null;

export const saveDraft = (d: BookingDraft) => {
  draft = d;
};
export const takeDraft = (salonId: string): BookingDraft | null => {
  const d = draft && draft.salonId === salonId ? draft : null;
  draft = null;
  return d;
};
