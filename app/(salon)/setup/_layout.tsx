import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';

export default function SetupLayout() {
  const { t } = useTranslation();
  return (
    <Stack>
      <Stack.Screen name="index" options={{ title: t('setup.title') }} />
      <Stack.Screen name="profile" options={{ title: t('setup.profile') }} />
      <Stack.Screen name="services" options={{ title: t('setup.services') }} />
      <Stack.Screen name="staff" options={{ title: t('setup.staff') }} />
      <Stack.Screen name="hours" options={{ title: t('setup.hours') }} />
      <Stack.Screen name="photos" options={{ title: t('setup.photos') }} />
    </Stack>
  );
}
