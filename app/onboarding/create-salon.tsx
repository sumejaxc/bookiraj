import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, TextInput, View } from 'react-native';

import { createSalon } from '../../src/api/salonAdmin';
import { formStyles as s } from '../../src/features/auth/styles';
import { setModeOverride, setSelectedSalon } from '../../src/features/mode/useMode';
import { rpcErrorKey } from '../../src/lib/errors';

export default function CreateSalon() {
  const { t } = useTranslation();
  const router = useRouter();
  const [name, setName] = useState('');
  const [city, setCity] = useState('');
  const [address, setAddress] = useState('');
  const [phone, setPhone] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (!name.trim() || !city.trim()) {
      setError(t('setup.required'));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const id = await createSalon({ name: name.trim(), city: city.trim(), address, phone });
      setSelectedSalon(id);
      setModeOverride('salon');
      router.replace('/(salon)/setup' as Href);
    } catch (e) {
      setError(t(`errors.${rpcErrorKey(e)}`));
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={s.screen}>
      <Text style={[s.text, { fontWeight: '700' }]}>{t('setup.createTitle')}</Text>
      <TextInput style={s.input} placeholder={t('setup.name')} value={name} onChangeText={setName} />
      <TextInput style={s.input} placeholder={t('setup.city')} value={city} onChangeText={setCity} />
      <TextInput style={s.input} placeholder={t('setup.address')} value={address} onChangeText={setAddress} />
      <TextInput
        style={s.input}
        placeholder={t('setup.phone')}
        value={phone}
        onChangeText={setPhone}
        keyboardType="phone-pad"
      />
      {error ? <Text style={s.error}>{error}</Text> : null}
      <Pressable style={s.button} onPress={submit} disabled={busy}>
        <Text style={s.buttonText}>{t('setup.create')}</Text>
      </Pressable>
    </View>
  );
}
