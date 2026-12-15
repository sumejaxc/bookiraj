import { useQueryClient } from '@tanstack/react-query';
import { useRouter, useSegments } from 'expo-router';
import { useEffect, useRef } from 'react';

import { SALONS_QUERY_KEY } from '../../lib/queryClient';
import { useGroupRouting } from '../mode/useGroupRouting';
import { resetModeOverride } from '../mode/useMode';
import { peekAfterSignIn } from './afterSignIn';
import { useOnboarding } from './useProfilePhone';
import { useSession } from './useSession';

export function AuthGate({ children }: { children: React.ReactNode }) {
  const { session, loading } = useSession();
  const queryClient = useQueryClient();
  const segments = useSegments() as string[];
  const router = useRouter();
  const group = segments[0];
  const uid = session?.user.id ?? null;
  const unverified = !!session && !session.user.email_confirmed_at;

  const welcomed = useRef(false);

  const phone = useOnboarding(unverified ? null : uid);
  const completing = group === 'complete-profile' || group === 'interests' || group === 'reset-password';

  // Whenever the signed-in user changes (sign in, sign out, switch), drop per-user state.
  useEffect(() => {
    // Only other users' entries: removing the current user's live query would
    // strand the screens already observing it (they would never see its data).
    queryClient.removeQueries({ queryKey: SALONS_QUERY_KEY, predicate: (q) => q.queryKey[1] !== uid });
    resetModeOverride();
  }, [uid, queryClient]);

  // Once per app start, the welcome screen plays before the home screen.
  // Only instead of the home screen, so a shared salon link still opens.
  const atHome = segments.length === 0 || (group === '(client)' && segments.slice(1).every((x) => x === '(tabs)' || x === 'index'));
  useEffect(() => {
    if (loading || welcomed.current) return;
    welcomed.current = true;
    if (!unverified && atHome) router.replace('/welcome');
  }, [loading, unverified, atHome, router]);

  useEffect(() => {
    if (loading) return;
    const onVerify = group === '(auth)' && segments[1] === 'verify-email';
    if (unverified && !onVerify) router.replace('/(auth)/verify-email');
    else if (phone.missing && !completing) router.replace('/complete-profile');
    else if (phone.needsInterests && !phone.missing && !completing) router.replace('/interests');
    // Wait for the phone check, so the pending return target isn't used up too early.
    else if (!unverified && session && group === '(auth)' && !phone.pending) {
      router.replace(peekAfterSignIn() ?? '/');
    }
  }, [loading, session, unverified, group, segments, router, phone.missing, phone.needsInterests, phone.pending, completing]);

  useGroupRouting(group, !loading && !unverified && !phone.missing && !completing);

  return <>{children}</>;
}
