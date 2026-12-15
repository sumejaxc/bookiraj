import { useRouter } from 'expo-router';
import { useEffect, useRef } from 'react';

import { useMode, type Mode } from './useMode';

// The one place that moves the user between the (client) and (salon) groups.
// - In (salon) without a salon to use: go to (client).
// - In (client) when the mode turns to 'salon' (first resolve after sign-in, or
//   a mode switch): go to the calendar, once per change.
// Nothing happens while memberships are loading, and a mode change made while
// on onboarding (which navigates itself) is consumed there; one made on an auth
// or the welcome screen stays pending until the user reaches an app group.
export function useGroupRouting(group: string | undefined, enabled: boolean) {
  const router = useRouter();
  const { mode, canUseSalon, settled } = useMode();
  const lastMode = useRef<Mode | null>(null);

  useEffect(() => {
    if (!enabled || !settled) return;
    // On auth and welcome screens (or before routing is known) leave the change pending, so
    // it is applied once the user lands in (client).
    if (!group || group === '(auth)' || group === 'welcome' || group === 'reset-password') return;
    const changed = lastMode.current !== mode;
    lastMode.current = mode;
    if (group === '(salon)' && !canUseSalon) router.replace('/');
    else if (group === '(client)' && mode === 'salon' && changed) router.replace('/(salon)/calendar');
  }, [enabled, settled, mode, canUseSalon, group, router]);
}
