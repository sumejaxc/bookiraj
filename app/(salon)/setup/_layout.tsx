import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { colors } from '../../../src/lib/theme';

export default function SetupLayout() {
  const { t } = useTranslation();
  return (
    // On iOS 26 (Liquid Glass) the native header is transparent by default and
    // screens start underneath it. An opaque header keeps every setup screen's
    // content below it, including screens added later.
    <Stack screenOptions={{ headerTransparent: false, headerBackButtonDisplayMode: 'minimal', headerStyle: { backgroundColor: colors.page } }}>
      <Stack.Screen name="index" options={{ title: t('setup.title') }} />
      <Stack.Screen name="profile" options={{ title: t('setup.profile') }} />
      <Stack.Screen name="services" options={{ title: t('setup.services') }} />
      <Stack.Screen name="packages" options={{ title: t('setup.packages') }} />
      <Stack.Screen name="promotions" options={{ title: t('setup.promotions') }} />
      <Stack.Screen name="staff" options={{ title: t('setup.staff') }} />
      <Stack.Screen name="hours" options={{ title: t('setup.hours') }} />
      <Stack.Screen name="clients" options={{ title: t('clients.title') }} />
      <Stack.Screen name="stats" options={{ title: t('stats.title') }} />
      <Stack.Screen name="client" options={{ title: t('setup.client') }} />
      <Stack.Screen name="worker" options={{ title: t('setup.worker') }} />
    </Stack>
  );
}
