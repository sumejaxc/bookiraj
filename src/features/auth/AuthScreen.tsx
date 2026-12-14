import { useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useTranslation } from 'react-i18next';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { LogoMark } from '../../components/Logo';
import { colors, space, themed, type } from '../../lib/theme';

export function AuthScreen({ headline, children }: { headline: string; children: React.ReactNode }) {
  const { t } = useTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const back = () => (router.canGoBack() ? router.back() : router.replace('/welcome'));
  return (
    <KeyboardAvoidingView style={s.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={[s.top, { paddingTop: insets.top + space.sm }]}>
        <Pressable accessibilityRole="button" accessibilityLabel={t('booking.back')} hitSlop={8} onPress={back} style={s.back}>
          <SymbolView name={{ ios: 'chevron.left', android: 'arrow_back', web: 'arrow_back' }} tintColor={colors.primary} size={20} />
        </Pressable>
        <Pressable accessibilityRole="button" hitSlop={12} onPress={() => router.replace('/')}>
          <Text style={s.skip}>{t('auth.browse')}</Text>
        </Pressable>
      </View>
      <ScrollView
        keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[s.page, { paddingBottom: insets.bottom + space.xl }]}
      >
        <View style={s.column}>
          <View style={s.head}>
            <LogoMark size={64} />
            <Text style={s.headline}>{headline}</Text>
          </View>
          {children}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const s = themed(() => StyleSheet.create({
  fill: { flex: 1, backgroundColor: colors.background },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: space.lg, paddingBottom: space.sm },
  back: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  // The form sits in the middle of what is left, and scrolls when it is taller.
  page: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: space.xl, paddingTop: space.lg },
  column: { width: '100%', maxWidth: 440, alignSelf: 'center', gap: space.lg },
  head: { alignItems: 'center', gap: space.md },
  headline: { ...type.title, textAlign: 'center' },
  skip: { ...type.strong, color: colors.primary },
}));
