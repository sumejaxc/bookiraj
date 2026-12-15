export const ERROR_KEYS = [
  'slot_taken',
  'outside_hours',
  'too_soon',
  'too_far',
  'staff_cannot_do_service',
  'not_allowed',
  'cancel_too_late',
  'owner_has_salon',
  'invalid_phone',
  'already_reviewed',
  'staff_has_bookings',
  'change_too_late',
  'owns_salon',
] as const;

export type ErrorKey = (typeof ERROR_KEYS)[number] | 'unknown';

export function rpcErrorKey(e: unknown): ErrorKey {
  const message =
    typeof e === 'object' && e !== null && 'message' in e ? (e as { message: unknown }).message : null;
  return (ERROR_KEYS as readonly unknown[]).includes(message) ? (message as ErrorKey) : 'unknown';
}
