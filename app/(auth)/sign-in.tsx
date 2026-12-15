import { Link, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, Text } from 'react-native';
import { Field } from '../../src/components/Field';

import { signIn } from '../../src/api/auth';
import { formStyles as s } from '../../src/features/auth/styles';
import { SocialButtons } from '../../src/features/auth/SocialButtons';
import { AuthScreen } from '../../src/features/auth/AuthScreen';

export default function SignIn() {
  const { t } = useTranslation();
  const router = useRouter();
  const params = useLocalSearchParams<{ email?: string }>();
  const [email, setEmail] = useState(params.email ?? '');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (!email.trim()) return setError(t('auth.emailRequired'));
    if (!password) return setError(t('auth.passwordRequired'));
    setError(null);
    setBusy(true);
    try {
      await signIn(email.trim(), password);
      // AuthGate moves a signed-in user off the auth screens (to the pending
      // return target, or home): the single place that navigates after sign-in.
    } catch (e) {
      if ((e as { code?: string } | null)?.code === 'email_not_confirmed') {
        router.replace({ pathname: '/(auth)/verify-email', params: { email: email.trim() } });
        return;
      }
      setError(t('auth.signInFailed'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthScreen headline={t('auth.signInHeadline')}>
      <Field
        label={t('auth.email')}
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        keyboardType="email-address"
      />
      <Field
        label={t('auth.password')}
        value={password}
        onChangeText={setPassword}
        secureTextEntry
      />
      <Link href={{ pathname: '/(auth)/forgot-password', params: { email } }} style={s.forgot}>
        {t('password.forgot')}
      </Link>
      {error ? <Text style={s.error}>{error}</Text> : null}
      <Pressable style={s.button} onPress={submit} disabled={busy}>
        <Text style={s.buttonText}>{t('auth.signIn')}</Text>
      </Pressable>
      <SocialButtons />
      <Link href="/(auth)/sign-up" style={s.link}>
        {t('auth.noAccount')}
      </Link>
    </AuthScreen>
  );
}
