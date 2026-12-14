import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';

import { completeProfile, signOut } from '../src/api/auth';
import { Field } from '../src/components/Field';
import { peekAfterSignIn } from '../src/features/auth/afterSignIn';
import { formStyles as s } from '../src/features/auth/styles';
import { profilePhoneKey } from '../src/features/auth/useProfilePhone';
import { useSession } from '../src/features/auth/useSession';
import { toBosnianMobile } from '../src/lib/phone';

export default function CompleteProfile() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { session } = useSession();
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
      queryClient.setQueryData(profilePhoneKey(userId), mobile);
      router.replace(peekAfterSignIn() ?? '/');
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
    <View style={[s.screen, { justifyContent: 'center' }]}>
      <Text style={s.text}>{t('auth.completeProfile')}</Text>
      <Field label={t('auth.phone')} value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
      {error ? <Text style={s.error}>{error}</Text> : null}
      <Pressable style={s.button} onPress={submit} disabled={busy}>
        <Text style={s.buttonText}>{t('auth.continue')}</Text>
      </Pressable>
      <Pressable onPress={leave}>
        <Text style={s.link}>{t('auth.signOut')}</Text>
      </Pressable>
    </View>
  );
}
