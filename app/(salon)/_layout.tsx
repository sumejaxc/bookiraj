import { Tabs } from 'expo-router';
import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { useTranslation } from 'react-i18next';
import { Platform } from 'react-native';

import { BubbleTabBar } from '../../src/components/BubbleTabBar';
import { useSalonRole } from '../../src/features/setup/useSalonRole';
import { colors } from '../../src/lib/theme';

const icon = (name: SymbolViewProps['name']) =>
  function TabIcon({ color }: { color: string | import('react-native').ColorValue }) {
    return <SymbolView name={name} tintColor={color} size={24} />;
  };

const SHOWN = ['calendar', 'clients', 'team', 'setup'];

export default function SalonLayout() {
  const { t } = useTranslation();
  // Only the owner manages the team; hairdressers get the other three tabs.
  const { role } = useSalonRole();
  const owner = role !== 'staff';
  // Appointment screens have their own header and bottom button.
  const full = { href: null, headerShown: false, tabBarStyle: { display: 'none' as const } };
  return (
    <Tabs
      tabBar={Platform.OS === 'android' ? undefined : (props) => <BubbleTabBar {...props} shown={owner ? SHOWN : SHOWN.filter((n) => n !== 'team')} />}
      screenOptions={{
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        headerShadowVisible: false,
        headerStyle: { backgroundColor: colors.page },
        headerTitleStyle: { fontWeight: '800', color: colors.text },
      }}
    >
      <Tabs.Screen name="calendar" options={{ title: t('tabs.calendar'), headerShown: false, tabBarIcon: icon({ ios: 'calendar', android: 'calendar_month', web: 'calendar_month' }) }} />
      <Tabs.Screen name="clients" options={{ title: t('tabs.clients'), headerShown: false, tabBarIcon: icon({ ios: 'person.crop.rectangle.stack', android: 'contacts', web: 'contacts' }) }} />
      <Tabs.Screen name="team" options={{ title: t('tabs.team'), headerShown: false, href: owner ? undefined : null, tabBarIcon: icon({ ios: 'person.3', android: 'groups', web: 'groups' }) }} />
      <Tabs.Screen name="setup" options={{ title: t('tabs.more'), headerShown: false, tabBarIcon: icon({ ios: 'ellipsis', android: 'more_horiz', web: 'more_horiz' }) }} />
      <Tabs.Screen name="booking/new" options={{ ...full, title: t('booking.manualTitle') }} />
      <Tabs.Screen name="booking/[id]" options={{ ...full, title: t('calendar.details') }} />
    </Tabs>
  );
}
