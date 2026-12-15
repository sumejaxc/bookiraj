import { Tabs } from 'expo-router';
import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { useTranslation } from 'react-i18next';
import { Platform } from 'react-native';

import { BubbleTabBar } from '../../../src/components/BubbleTabBar';
import { colors } from '../../../src/lib/theme';

const icon = (name: SymbolViewProps['name']) =>
  function TabIcon({ color }: { color: string | import('react-native').ColorValue }) {
    return <SymbolView name={name} tintColor={color} size={24} />;
  };

export default function ClientTabs() {
  const { t } = useTranslation();
  return (
    <Tabs
      tabBar={Platform.OS === 'android' ? undefined : (props) => <BubbleTabBar {...props} />}
      screenOptions={{
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        headerShadowVisible: false,
        headerStyle: { backgroundColor: colors.page },
        headerTitleStyle: { fontWeight: '800', color: colors.text },
      }}
    >
      <Tabs.Screen name="index" options={{ title: t('tabs.salons'), headerShown: false, tabBarIcon: icon({ ios: 'magnifyingglass', android: 'search', web: 'search' }) }} />
      <Tabs.Screen name="discover" options={{ title: t('tabs.discover'), tabBarIcon: icon({ ios: 'sparkles', android: 'explore', web: 'explore' }) }} />
      <Tabs.Screen name="bookings" options={{ title: t('tabs.bookings'), tabBarIcon: icon({ ios: 'calendar', android: 'calendar_month', web: 'calendar_month' }) }} />
      <Tabs.Screen name="profile" options={{ title: t('tabs.profile'), tabBarIcon: icon({ ios: 'person', android: 'person', web: 'person' }) }} />
    </Tabs>
  );
}
