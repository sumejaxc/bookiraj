import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import * as Localization from 'expo-localization';
import { Stack, useRouter, useSegments } from 'expo-router';
import { useEffect, useState } from 'react';

import { useSession } from '../src/features/auth/useSession';
import { initI18n } from '../src/lib/i18n';

const queryClient = new QueryClient();

function AuthGate({ children }: { children: React.ReactNode }) {
  const { session, loading } = useSession();
  const segments = useSegments();
  const router = useRouter();
  const group = segments[0] as string | undefined;
  const unverified = !!session && !session.user.email_confirmed_at;

  useEffect(() => {
    if (loading) return;
    const onVerify = group === '(auth)' && (segments as string[])[1] === 'verify-email';
    if (unverified && !onVerify) router.replace('/(auth)/verify-email');
    else if (!unverified && session && group === '(auth)') router.replace('/');
  }, [loading, session, unverified, group, segments, router]);

  return <>{children}</>;
}

export default function RootLayout() {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    initI18n(Localization.getLocales()[0]?.languageCode ?? undefined).then(() => setReady(true));
  }, []);

  if (!ready) return null;

  return (
    <QueryClientProvider client={queryClient}>
      <AuthGate>
        <Stack screenOptions={{ headerShown: false }} />
      </AuthGate>
    </QueryClientProvider>
  );
}
