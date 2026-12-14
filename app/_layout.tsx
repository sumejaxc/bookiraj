import { QueryClientProvider } from '@tanstack/react-query';
import { BricolageGrotesque_800ExtraBold, useFonts } from '@expo-google-fonts/bricolage-grotesque';
import * as Localization from 'expo-localization';
import { DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { useEffect, useState } from 'react';

import { AuthGate } from '../src/features/auth/AuthGate';
import { initI18n } from '../src/lib/i18n';
import { queryClient } from '../src/lib/queryClient';
import { colors } from '../src/lib/theme';

const navTheme = {
  ...DefaultTheme,
  colors: { ...DefaultTheme.colors, background: colors.background, card: colors.background, text: colors.text, border: colors.border, primary: colors.primary },
};

export default function RootLayout() {
  const [ready, setReady] = useState(false);
  const [fontsLoaded, fontError] = useFonts({ BricolageGrotesque_800ExtraBold });

  useEffect(() => {
    initI18n(Localization.getLocales()[0]?.languageCode ?? undefined).then(() => setReady(true));
  }, []);

  if (!ready || (!fontsLoaded && !fontError)) return null;

  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider value={navTheme}>
        <AuthGate>
          <Stack screenOptions={{ headerShown: false }} />
        </AuthGate>
      </ThemeProvider>
    </QueryClientProvider>
  );
}
