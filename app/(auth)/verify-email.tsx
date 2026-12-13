import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';

import { resendVerification, signOut } from '../../src/api/auth';
import { formStyles as s } from '../../src/features/auth/styles';
import { supabase } from '../../src/lib/supabase';

export default function VerifyEmail() {
  const { t } = useTranslation();
  const router = useRouter();
  const [message, setMessage] = useState<string | null>(null);

  async function check() {
    const { data } = await supabase.auth.refreshSession();
    if (data.session?.user.email_confirmed_at) router.replace('/');
    else setMessage(t('auth.verifyStillPending'));
  }

  async function resend() {
    const { data } = await supabase.auth.getSession();
    const email = data.session?.user.email;
    if (!email) return;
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
