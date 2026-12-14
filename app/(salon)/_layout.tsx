import { Tabs } from 'expo-router';
import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { useTranslation } from 'react-i18next';
import { Platform } from 'react-native';

import { BubbleTabBar } from '../../src/components/BubbleTabBar';
import { colors } from '../../src/lib/theme';

const icon = (name: SymbolViewProps['name']) =>
  function TabIcon({ color }: { color: string | import('react-native').ColorValue }) {
    return <SymbolView name={name} tintColor={color} size={24} />;
  };

const SHOWN = ['calendar', 'setup', 'profile'];

export default function SalonLayout() {
  const { t } = useTranslation();
  // Appointment screens have their own header and bottom button.
  const full = { href: null, headerShown: false, tabBarStyle: { display: 'none' as const } };
  return (
    <Tabs
      tabBar={Platform.OS === 'android' ? undefined : (props) => <BubbleTabBar {...props} shown={SHOWN} />}
      screenOptions={{
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        headerShadowVisible: false,
        headerStyle: { backgroundColor: colors.page },
        headerTitleStyle: { fontWeight: '800', color: colors.text },
      }}
    >
      <Tabs.Screen name="calendar" options={{ title: t('tabs.calendar'), headerShown: false, tabBarIcon: icon({ ios: 'calendar', android: 'calendar_month', web: 'calendar_month' }) }} />
      <Tabs.Screen name="setup" options={{ title: t('tabs.setup'), headerShown: false, tabBarIcon: icon({ ios: 'scissors', android: 'content_cut', web: 'content_cut' }) }} />
      <Tabs.Screen name="profile" options={{ title: t('tabs.profile'), tabBarIcon: icon({ ios: 'person', android: 'person', web: 'person' }) }} />
      <Tabs.Screen name="booking/new" options={{ ...full, title: t('booking.manualTitle') }} />
      <Tabs.Screen name="booking/[id]" options={{ ...full, title: t('calendar.details') }} />
    </Tabs>
  );
}
