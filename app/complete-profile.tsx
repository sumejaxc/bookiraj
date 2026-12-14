import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { KeyboardAvoidingView, Platform, Pressable, Text, View } from 'react-native';

import { completeProfile, signOut } from '../src/api/auth';
import { Field } from '../src/components/Field';
import { LogoMark } from '../src/components/Logo';
import { Button } from '../src/components/ui';
import { peekAfterSignIn } from '../src/features/auth/afterSignIn';
import { formStyles as s } from '../src/features/auth/styles';
import { onboardingKey, useOnboarding } from '../src/features/auth/useProfilePhone';
import { useSession } from '../src/features/auth/useSession';
import { toBosnianMobile } from '../src/lib/phone';
import { space, type } from '../src/lib/theme';

export default function CompleteProfile() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { session } = useSession();
  const { needsInterests } = useOnboarding(session?.user.id ?? null);
  const [phone, setPhone] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit() {
    const userId = session?.user.id;
    if (!userId) return;
    if (!phone.trim()) return setError(t('auth.phoneRequired'));
    const mobile = toBosnianMobile(phone);
    if (!mobile) return setError(t('auth.phoneBosnian'));
    setError(null);
    setBusy(true);
    try {
      await completeProfile(userId, mobile, i18n.language === 'en' ? 'en' : 'bs');
      queryClient.setQueryData(onboardingKey(userId), (old: object | undefined) => ({ interests: null, ...old, phone: mobile }));
      // Interests come next; going there directly keeps the return target for after.
      router.replace(needsInterests ? '/interests' : (peekAfterSignIn() ?? '/'));
    } catch {
      setError(t('errors.unknown'));
    } finally {
      setBusy(false);
    }
  }

  async function leave() {
    await signOut();
    router.replace('/');
  }

  return (
    <KeyboardAvoidingView style={[s.screen, { alignItems: 'center' }]} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={{ width: '100%', maxWidth: 440, gap: space.lg }}>
        <View style={{ alignItems: 'center', gap: space.md }}>
          <LogoMark size={64} />
          <Text style={[type.title, { textAlign: 'center' }]}>{t('auth.completeProfile')}</Text>
        </View>
        <Field label={t('auth.phone')} value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
        {error ? <Text style={s.error}>{error}</Text> : null}
        <Button label={t('auth.continue')} onPress={submit} disabled={busy} />
        <Pressable onPress={leave}>
          <Text style={s.link}>{t('auth.signOut')}</Text>
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}
