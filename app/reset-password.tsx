import * as Linking from 'expo-linking';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text } from 'react-native';

import { openResetLink, setPassword } from '../src/api/auth';
import { Button } from '../src/components/ui';
import { AuthScreen } from '../src/features/auth/AuthScreen';
import { NewPasswordForm } from '../src/features/auth/NewPasswordForm';
import { formStyles as s } from '../src/features/auth/styles';

// Where the link from the "forgot password" email lands.
export default function ResetPassword() {
  const { t } = useTranslation();
  const router = useRouter();
  const url = Linking.useURL();
  const [state, setState] = useState<'opening' | 'ready' | 'bad'>('opening');

  useEffect(() => {
    if (!url?.includes('reset-password')) return;
    openResetLink(url).then(() => setState('ready'), () => setState('bad'));
  }, [url]);

  return (
    <AuthScreen headline={t('password.newHeadline')}>
      {state === 'ready' ? (
        <NewPasswordForm onSave={async (next) => { await setPassword(next); router.replace('/'); }} />
      ) : (
        <>
          <Text style={s.text}>{t(state === 'bad' ? 'password.badLink' : 'password.opening')}</Text>
          {state === 'bad' ? <Button label={t('password.sendAgain')} onPress={() => router.replace('/(auth)/forgot-password')} /> : null}
        </>
      )}
    </AuthScreen>
  );
}
