import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text } from 'react-native';

import { Field } from '../../components/Field';
import { Button } from '../../components/ui';
import { formStyles as s } from './styles';

const MIN = 6;

// A new password typed twice, with the current one first when it must be checked.
export function NewPasswordForm({ askCurrent, onSave }: { askCurrent?: boolean; onSave: (next: string, current: string) => Promise<void> }) {
  const { t } = useTranslation();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [again, setAgain] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function save() {
    if (askCurrent && !current) return setError(t('password.currentRequired'));
    if (next.length < MIN) return setError(t('password.tooShort', { count: MIN }));
    if (next !== again) return setError(t('password.different'));
    setError(null);
    setBusy(true);
    try {
      await onSave(next, current);
    } catch (e) {
      const code = (e as { code?: string } | null)?.code;
      setError(t(code === 'invalid_credentials' ? 'password.wrongCurrent' : code === 'same_password' ? 'password.same' : 'errors.unknown'));
      setBusy(false);
    }
  }

  return (
    <>
      {askCurrent ? <Field label={t('password.current')} value={current} onChangeText={setCurrent} secureTextEntry /> : null}
      <Field label={t('password.new')} value={next} onChangeText={setNext} secureTextEntry />
      <Field label={t('password.again')} value={again} onChangeText={setAgain} secureTextEntry />
      {error ? <Text style={s.error}>{error}</Text> : null}
      <Button label={t('password.save')} disabled={busy} onPress={save} />
    </>
  );
}
