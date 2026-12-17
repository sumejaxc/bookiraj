import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { colors } from '../../../src/lib/theme';

export default function ClientsLayout() {
  const { t } = useTranslation();
  return (
    <Stack screenOptions={{ headerTransparent: false, headerBackButtonDisplayMode: 'minimal', headerStyle: { backgroundColor: colors.page } }}>
      <Stack.Screen name="index" options={{ title: t('clients.title') }} />
      <Stack.Screen name="client" options={{ title: t('setup.client') }} />
    </Stack>
  );
}
