import { Tabs, useRouter } from 'expo-router';
import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { useTranslation } from 'react-i18next';
import { Platform, Pressable } from 'react-native';

import { BubbleTabBar } from '../../src/components/BubbleTabBar';
import { colors } from '../../src/lib/theme';

const icon = (name: SymbolViewProps['name']) =>
  function TabIcon({ color }: { color: string | import('react-native').ColorValue }) {
    return <SymbolView name={name} tintColor={color} size={24} />;
  };

export default function ClientLayout() {
  const { t } = useTranslation();
  const router = useRouter();
  // These two are tab screens without a tab, so they get no back button of their own.
  const back = () => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('booking.back')}
      hitSlop={12}
      style={{ paddingHorizontal: 16 }}
      onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
    >
      <SymbolView name={{ ios: 'chevron.left', android: 'arrow_back', web: 'arrow_back' }} tintColor={colors.primary} size={24} />
    </Pressable>
  );
  return (
    <Tabs
      tabBar={Platform.OS === 'android' ? undefined : (props) => <BubbleTabBar {...props} />}
      screenOptions={{
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        headerShadowVisible: false,
        headerTitleStyle: { fontWeight: '800', color: colors.text },
      }}
    >
      <Tabs.Screen name="index" options={{ title: t('tabs.salons'), headerShown: false, tabBarIcon: icon({ ios: 'magnifyingglass', android: 'search', web: 'search' }) }} />
      <Tabs.Screen name="bookings" options={{ title: t('tabs.bookings'), tabBarIcon: icon({ ios: 'calendar', android: 'calendar_month', web: 'calendar_month' }) }} />
      <Tabs.Screen name="profile" options={{ title: t('tabs.profile'), tabBarIcon: icon({ ios: 'person', android: 'person', web: 'person' }) }} />
      <Tabs.Screen name="salon/[id]" options={{ href: null, title: t('tabs.salons'), headerLeft: back }} />
      <Tabs.Screen name="book/[salonId]" options={{ href: null, title: t('booking.title'), headerLeft: back }} />
    </Tabs>
  );
}
