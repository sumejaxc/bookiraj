import { Redirect, Tabs } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { useMode } from '../../src/features/mode/useMode';

export default function SalonLayout() {
  const { t } = useTranslation();
  const { mode, canUseSalon } = useMode();
  if (!canUseSalon || mode !== 'salon') return <Redirect href="/(client)" />;
  return (
    <Tabs>
      <Tabs.Screen name="calendar" options={{ title: t('tabs.calendar') }} />
      <Tabs.Screen name="setup" options={{ title: t('tabs.setup'), headerShown: false }} />
      <Tabs.Screen name="profile" options={{ title: t('tabs.profile') }} />
    </Tabs>
  );
}
