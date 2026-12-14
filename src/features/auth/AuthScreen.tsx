import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Logo } from '../../components/Logo';
import { colors, space, type } from '../../lib/theme';

export function AuthScreen({ headline, children }: { headline: string; children: React.ReactNode }) {
  const { t } = useTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView style={s.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[s.page, { paddingTop: insets.top + space.lg, paddingBottom: insets.bottom + space.xl }]}
      >
        <View style={s.column}>
          <View style={s.top}>
            <Logo />
            <Pressable accessibilityRole="button" hitSlop={12} onPress={() => router.replace('/')}>
              <Text style={s.skip}>{t('auth.browse')}</Text>
            </Pressable>
          </View>
          <Text style={type.title}>{headline}</Text>
          {children}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1, backgroundColor: colors.background },
  page: { flexGrow: 1, paddingHorizontal: space.xl },
  column: { width: '100%', maxWidth: 440, alignSelf: 'center', gap: space.lg },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: space.sm },
  skip: { ...type.strong, color: colors.primary },
});
