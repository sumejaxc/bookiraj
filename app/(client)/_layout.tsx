import { Redirect, Tabs } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { useMode } from '../../src/features/mode/useMode';

export default function ClientLayout() {
  const { t } = useTranslation();
  const { mode } = useMode();
  if (mode === 'salon') return <Redirect href="/(salon)/calendar" />;
  return (
    <Tabs>
      <Tabs.Screen name="index" options={{ title: t('tabs.salons') }} />
      <Tabs.Screen name="bookings" options={{ title: t('tabs.bookings') }} />
      <Tabs.Screen name="profile" options={{ title: t('tabs.profile') }} />
      <Tabs.Screen name="salon/[id]" options={{ href: null, title: t('tabs.salons') }} />
      <Tabs.Screen name="book/[salonId]" options={{ href: null, title: t('tabs.salons') }} />
    </Tabs>
  );
}
