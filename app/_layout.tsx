import { QueryClientProvider } from '@tanstack/react-query';
import { BricolageGrotesque_800ExtraBold, useFonts } from '@expo-google-fonts/bricolage-grotesque';
import { DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';

import { DismissKeyboard } from '../src/components/DismissKeyboard';
import { ReviewReminders } from '../src/features/notifications/useReviewReminders';
import { AuthGate } from '../src/features/auth/AuthGate';
import { Intro } from '../src/features/welcome/Intro';
import { initI18n } from '../src/lib/i18n';
import { queryClient } from '../src/lib/queryClient';
import { loadPreference } from '../src/lib/preferences';
import { colors, setScheme, useScheme, type Scheme } from '../src/lib/theme';

// Outside the component, so it is rebuilt whenever the theme changes.
const makeNavTheme = (scheme: Scheme) => ({
  ...DefaultTheme,
  dark: scheme === 'dark',
  colors: { ...DefaultTheme.colors, background: colors.background, card: colors.background, text: colors.text, border: colors.border, primary: colors.primary },
});

export default function RootLayout() {
  const [ready, setReady] = useState(false);
  const [fontsLoaded, fontError] = useFonts({ BricolageGrotesque_800ExtraBold });
  const scheme = useScheme();

  useEffect(() => {
    Promise.all([loadPreference('language'), loadPreference('theme')]).then(async ([language, theme]) => {
      setScheme(theme === 'dark' ? 'dark' : 'light');
      await initI18n(language ?? undefined);
      setReady(true);
    });
  }, []);

  if (!ready || (!fontsLoaded && !fontError)) return null;

  const navTheme = makeNavTheme(scheme);

  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider value={navTheme}>
        <AuthGate>
          <ReviewReminders />
          <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
          <DismissKeyboard>
            <Stack key={scheme} screenOptions={{ headerShown: false }} />
          </DismissKeyboard>
          <Intro />
        </AuthGate>
      </ThemeProvider>
    </QueryClientProvider>
  );
}
