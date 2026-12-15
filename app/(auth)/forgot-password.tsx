import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, Text } from 'react-native';

import { requestPasswordReset } from '../../src/api/auth';
import { Field } from '../../src/components/Field';
import { AuthScreen } from '../../src/features/auth/AuthScreen';
import { formStyles as s } from '../../src/features/auth/styles';

export default function ForgotPassword() {
  const { t } = useTranslation();
  const params = useLocalSearchParams<{ email?: string }>();
  const [email, setEmail] = useState(params.email ?? '');
  const [message, setMessage] = useState<{ text: string; bad?: boolean } | null>(null);
  const [busy, setBusy] = useState(false);

  async function send() {
    if (!email.trim()) return setMessage({ text: t('auth.emailRequired'), bad: true });
    setMessage(null);
    setBusy(true);
    try {
      await requestPasswordReset(email.trim());
      // Said whether or not the address has an account, so none can be probed.
      setMessage({ text: t('password.sent') });
    } catch {
      setMessage({ text: t('password.sendFailed'), bad: true });
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthScreen headline={t('password.forgotHeadline')}>
      <Text style={s.muted}>{t('password.forgotHint')}</Text>
      <Field label={t('auth.email')} value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" />
      {message ? <Text style={message.bad ? s.error : s.text}>{message.text}</Text> : null}
      <Pressable accessibilityRole="button" style={s.button} onPress={send} disabled={busy}>
        <Text style={s.buttonText}>{t('password.send')}</Text>
      </Pressable>
    </AuthScreen>
  );
}
