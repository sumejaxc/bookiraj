import { Tabs } from 'expo-router';
import { useTranslation } from 'react-i18next';

export default function SalonLayout() {
  const { t } = useTranslation();
  return (
    <Tabs>
      <Tabs.Screen name="calendar" options={{ title: t('tabs.calendar') }} />
      <Tabs.Screen name="setup" options={{ title: t('tabs.setup'), headerShown: false }} />
      <Tabs.Screen name="profile" options={{ title: t('tabs.profile') }} />
      <Tabs.Screen name="booking/new" options={{ href: null, title: t('booking.manualTitle') }} />
      <Tabs.Screen name="booking/[id]" options={{ href: null, title: t('calendar.details') }} />
    </Tabs>
  );
}
