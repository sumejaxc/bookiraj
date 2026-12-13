import { Link, useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, TextInput, View } from 'react-native';

import { signUp } from '../../src/api/auth';
import { formStyles as s } from '../../src/features/auth/styles';
import { rpcErrorKey } from '../../src/lib/errors';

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
    if (phone.replace(/\D/g, '').length < 8) return setError(t('errors.invalid_phone'));
    if (!password) return setError(t('auth.passwordRequired'));
    setError(null);
    setBusy(true);
    try {
      await signUp({
        fullName: fullName.trim(),
        email: email.trim(),
        phone,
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
    <View style={s.screen}>
      <TextInput style={s.input} placeholder={t('auth.fullName')} value={fullName} onChangeText={setFullName} />
      <TextInput
        style={s.input}
        placeholder={t('auth.email')}
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        keyboardType="email-address"
      />
      <TextInput
        style={s.input}
        placeholder={t('auth.phone')}
        value={phone}
        onChangeText={setPhone}
        keyboardType="phone-pad"
      />
      <TextInput
        style={s.input}
        placeholder={t('auth.password')}
        value={password}
        onChangeText={setPassword}
        secureTextEntry
      />
      {error ? <Text style={s.error}>{error}</Text> : null}
      <Pressable style={s.button} onPress={submit} disabled={busy}>
        <Text style={s.buttonText}>{t('auth.signUp')}</Text>
      </Pressable>
      <Link href="/(auth)/sign-in" style={s.link}>
        {t('auth.haveAccount')}
      </Link>
    </View>
  );
}
