import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';

import { changePassword, setPassword } from '../../src/api/auth';
import { ScreenHeader } from '../../src/components/ScreenHeader';
import { NewPasswordForm } from '../../src/features/auth/NewPasswordForm';
import { useSession } from '../../src/features/auth/useSession';
import { colors, space, themed, type } from '../../src/lib/theme';

export default function ChangePassword() {
  const { t } = useTranslation();
  const router = useRouter();
  const { session } = useSession();
  const email = session?.user.email ?? '';
  // Someone who only ever used Google or Apple has no password to check yet.
  const hasPassword = session?.user.identities?.some((i) => i.provider === 'email') ?? true;

  async function save(next: string, current: string) {
    if (hasPassword) await changePassword(email, current, next);
    else await setPassword(next);
    Alert.alert(t('password.changed'));
    router.back();
  }

  return (
    <View style={s.screen}>
      <ScreenHeader title={t('password.change')} onBack={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
      <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" contentContainerStyle={s.page}>
        {hasPassword ? null : <Text style={type.muted}>{t('password.noneYet')}</Text>}
        <NewPasswordForm askCurrent={hasPassword} onSave={save} />
      </ScrollView>
    </View>
  );
}

const s = themed(() => StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  page: { padding: space.xl, gap: space.md },
}));
