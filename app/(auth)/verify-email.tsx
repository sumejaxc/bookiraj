import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';

import { resendVerification, signOut } from '../../src/api/auth';
import { formStyles as s } from '../../src/features/auth/styles';
import { supabase } from '../../src/lib/supabase';

export default function VerifyEmail() {
  const { t } = useTranslation();
  const router = useRouter();
  const params = useLocalSearchParams<{ email?: string }>();
  const [message, setMessage] = useState<string | null>(null);

  async function currentEmail(): Promise<string | undefined> {
    if (params.email) return params.email;
    const { data } = await supabase.auth.getSession();
    return data.session?.user.email;
  }

  async function check() {
    const { data } = await supabase.auth.getSession();
    if (data.session) {
      const refreshed = await supabase.auth.refreshSession();
      if (refreshed.data.session?.user.email_confirmed_at) return router.replace('/');
    }
    const email = await currentEmail();
    router.replace({ pathname: '/(auth)/sign-in', params: email ? { email } : {} });
  }

  async function resend() {
    const email = await currentEmail();
    if (!email) return setMessage(t('errors.unknown'));
    try {
      await resendVerification(email);
      setMessage(t('auth.resent'));
    } catch {
      setMessage(t('errors.unknown'));
    }
  }

  async function leave() {
    await signOut();
    router.replace('/(auth)/sign-in');
  }

  return (
    <View style={s.screen}>
      <Text style={[s.text, { fontWeight: '700' }]}>{t('auth.verifyTitle')}</Text>
      <Text style={s.text}>{t('auth.verifyBody')}</Text>
      {message ? <Text style={s.text}>{message}</Text> : null}
      <Pressable style={s.button} onPress={check}>
        <Text style={s.buttonText}>{t('auth.verifyContinue')}</Text>
      </Pressable>
      <Pressable onPress={resend}>
        <Text style={s.link}>{t('auth.verifyResend')}</Text>
      </Pressable>
      <Pressable onPress={leave}>
        <Text style={s.link}>{t('auth.signOut')}</Text>
      </Pressable>
    </View>
  );
}
