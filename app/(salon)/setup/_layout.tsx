import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { colors } from '../../../src/lib/theme';

// On iOS 26 (Liquid Glass) the native header is transparent by default and
// screens start underneath it. An opaque header keeps every setup screen's
// content below it, including screens added later.
const setupScreenOptions = {
  headerTransparent: false,
  headerStyle: { backgroundColor: colors.background },
} as const;

export default function SetupLayout() {
  const { t } = useTranslation();
  return (
    <Stack screenOptions={setupScreenOptions}>
      <Stack.Screen name="index" options={{ title: t('setup.title') }} />
      <Stack.Screen name="profile" options={{ title: t('setup.profile') }} />
      <Stack.Screen name="services" options={{ title: t('setup.services') }} />
      <Stack.Screen name="staff" options={{ title: t('setup.staff') }} />
      <Stack.Screen name="hours" options={{ title: t('setup.hours') }} />
      <Stack.Screen name="photos" options={{ title: t('setup.photos') }} />
    </Stack>
  );
}
