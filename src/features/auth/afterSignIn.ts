import type { Href } from 'expo-router';

// Where to go once a sign-in completes (e.g. back to the booking Confirm step).
// Read by the sign-in screen and AuthGate; cleared by whoever consumes it.
let target: Href | null = null;

export const setAfterSignIn = (href: Href) => {
  target = href;
};
export const peekAfterSignIn = (): Href | null => target;
export const clearAfterSignIn = () => {
  target = null;
};
