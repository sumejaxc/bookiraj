import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, Text } from 'react-native';

import { signInWithGoogle } from '../../api/auth';
import { formStyles as s } from './styles';

export function GoogleButton() {
  const { t } = useTranslation();
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);

  async function press() {
    setFailed(false);
    setBusy(true);
    try {
      await signInWithGoogle();
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Pressable style={s.button} onPress={press} disabled={busy}>
        <Text style={s.buttonText}>{t('auth.google')}</Text>
      </Pressable>
      {failed ? <Text style={s.error}>{t('auth.googleFailed')}</Text> : null}
    </>
  );
}
