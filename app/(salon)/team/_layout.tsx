import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { colors } from '../../../src/lib/theme';

export default function TeamLayout() {
  const { t } = useTranslation();
  return (
    <Stack screenOptions={{ headerTransparent: false, headerBackButtonDisplayMode: 'minimal', headerStyle: { backgroundColor: colors.page } }}>
      <Stack.Screen name="index" options={{ title: t('tabs.team') }} />
      <Stack.Screen name="worker" options={{ title: t('setup.worker') }} />
    </Stack>
  );
}
