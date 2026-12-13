import { useQueryClient } from '@tanstack/react-query';
import { useRouter, useSegments } from 'expo-router';
import { useEffect } from 'react';

import { SALONS_QUERY_KEY } from '../../lib/queryClient';
import { useGroupRouting } from '../mode/useGroupRouting';
import { resetModeOverride } from '../mode/useMode';
import { peekAfterSignIn } from './afterSignIn';
import { useSession } from './useSession';

export function AuthGate({ children }: { children: React.ReactNode }) {
  const { session, loading } = useSession();
  const queryClient = useQueryClient();
  const segments = useSegments() as string[];
  const router = useRouter();
  const group = segments[0];
  const uid = session?.user.id ?? null;
  const unverified = !!session && !session.user.email_confirmed_at;

  // Whenever the signed-in user changes (sign in, sign out, switch), drop per-user state.
  useEffect(() => {
    // Only other users' entries: removing the current user's live query would
    // strand the screens already observing it (they would never see its data).
    queryClient.removeQueries({ queryKey: SALONS_QUERY_KEY, predicate: (q) => q.queryKey[1] !== uid });
    resetModeOverride();
  }, [uid, queryClient]);

  useEffect(() => {
    if (loading) return;
    const onVerify = group === '(auth)' && segments[1] === 'verify-email';
    if (unverified && !onVerify) router.replace('/(auth)/verify-email');
    else if (!unverified && session && group === '(auth)') router.replace(peekAfterSignIn() ?? '/');
  }, [loading, session, unverified, group, segments, router]);

  useGroupRouting(group, !loading && !unverified);

  return <>{children}</>;
}
