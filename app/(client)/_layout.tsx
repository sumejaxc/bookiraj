import { Tabs } from 'expo-router';
import { useTranslation } from 'react-i18next';

export default function ClientLayout() {
  const { t } = useTranslation();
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
