import * as ImagePicker from 'expo-image-picker';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, Text, TextInput } from 'react-native';

import { saveStaff } from '../../../src/api/salonAdmin';
import { formStyles as s } from '../../../src/features/auth/styles';
import { useMode } from '../../../src/features/mode/useMode';
import { useSalonStaff } from '../../../src/features/setup/useSalonRole';

export default function Staff() {
  const { t } = useTranslation();
  const { salonId } = useMode();
  const queryClient = useQueryClient();
  const { data: staff } = useSalonStaff(salonId);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [photoUri, setPhotoUri] = useState<string | undefined>();
  const [error, setError] = useState<string | null>(null);

  async function pick() {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.7,
    });
    if (!res.canceled) setPhotoUri(res.assets[0].uri);
  }

  async function add() {
    if (!salonId) return;
    setError(null);
    try {
      await saveStaff({ salonId, displayName: name, photoUri, inviteEmail: email });
      setName('');
      setEmail('');
      setPhotoUri(undefined);
      await queryClient.invalidateQueries({ queryKey: ['salon-staff', salonId] });
    } catch (e) {
      setError(e instanceof Error ? e.message : t('errors.unknown'));
    }
  }

  return (
    <ScrollView contentContainerStyle={{ padding: 24, gap: 12 }}>
      {(staff ?? []).length === 0 ? <Text style={s.text}>{t('setup.noStaff')}</Text> : null}
      {(staff ?? []).map((st) => (
        <Text key={st.id} style={s.text}>{st.display_name}</Text>
      ))}
      <TextInput style={s.input} placeholder={t('setup.staffName')} value={name} onChangeText={setName} />
      <TextInput
        style={s.input}
        placeholder={t('setup.inviteEmail')}
        value={email}
        onChangeText={setEmail}
        keyboardType="email-address"
        autoCapitalize="none"
      />
      <Pressable onPress={pick}>
        <Text style={s.link}>{photoUri ? '✓ ' : ''}{t('setup.pickPhoto')}</Text>
      </Pressable>
      {error ? <Text style={s.error}>{error}</Text> : null}
      <Pressable style={s.button} onPress={add}>
        <Text style={s.buttonText}>{t('setup.addStaff')}</Text>
      </Pressable>
    </ScrollView>
  );
}
