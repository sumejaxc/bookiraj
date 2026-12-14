import { Link, useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, Text } from 'react-native';
import { Field } from '../../src/components/Field';

import { signUp } from '../../src/api/auth';
import { formStyles as s } from '../../src/features/auth/styles';
import { SocialButtons } from '../../src/features/auth/SocialButtons';
import { AuthScreen } from '../../src/features/auth/AuthScreen';
import { rpcErrorKey } from '../../src/lib/errors';
import { toBosnianMobile } from '../../src/lib/phone';

export default function SignUp() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (!fullName.trim()) return setError(t('auth.nameRequired'));
    if (!email.trim()) return setError(t('auth.emailRequired'));
    if (!phone.trim()) return setError(t('auth.phoneRequired'));
    const mobile = toBosnianMobile(phone);
    if (!mobile) return setError(t('auth.phoneBosnian'));
    if (!password) return setError(t('auth.passwordRequired'));
    setError(null);
    setBusy(true);
    try {
      await signUp({
        fullName: fullName.trim(),
        email: email.trim(),
        phone: mobile,
        password,
        locale: i18n.language === 'en' ? 'en' : 'bs',
      });
      router.replace({ pathname: '/(auth)/verify-email', params: { email: email.trim() } });
    } catch (e) {
      setError(t(`errors.${rpcErrorKey(e)}`));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthScreen headline={t('auth.signUpHeadline')}>
      <Field label={t('auth.fullName')} value={fullName} onChangeText={setFullName} />
      <Field
        label={t('auth.email')}
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        keyboardType="email-address"
      />
      <Field
        label={t('auth.phone')}
        value={phone}
        onChangeText={setPhone}
        keyboardType="phone-pad"
      />
      <Field
        label={t('auth.password')}
        value={password}
        onChangeText={setPassword}
        secureTextEntry
      />
      {error ? <Text style={s.error}>{error}</Text> : null}
      <Pressable style={s.button} onPress={submit} disabled={busy}>
        <Text style={s.buttonText}>{t('auth.signUp')}</Text>
      </Pressable>
      <SocialButtons />
      <Link href="/(auth)/sign-in" style={s.link}>
        {t('auth.haveAccount')}
      </Link>
    </AuthScreen>
  );
}
