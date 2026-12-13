import { useQueryClient } from '@tanstack/react-query';
import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';

import { saveStaff } from '../../../src/api/salonAdmin';
import { formStyles as s } from '../../../src/features/auth/styles';
import { useMode } from '../../../src/features/mode/useMode';
import { useSalonServices, useStaffServiceIds } from '../../../src/features/setup/queries';
import { useSalonStaff } from '../../../src/features/setup/useSalonRole';

export default function Staff() {
  const { t } = useTranslation();
  const { salonId } = useMode();
  const queryClient = useQueryClient();
  const { data: staff } = useSalonStaff(salonId);
  const { data: services } = useSalonServices(salonId);
  const [editingId, setEditingId] = useState<string | null>(null);
  const { data: currentIds } = useStaffServiceIds(editingId);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [photoUri, setPhotoUri] = useState<string | undefined>();
  // null = not touched yet; fall back to the saved links (or none for a new person)
  const [picked, setPicked] = useState<string[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const serviceIds = picked ?? (editingId ? currentIds : []) ?? [];
  const editingLoading = !!editingId && picked === null && currentIds === undefined;

  function reset() {
    setEditingId(null);
    setName('');
    setEmail('');
    setPhotoUri(undefined);
    setPicked(null);
  }

  function toggle(id: string) {
    setPicked(serviceIds.includes(id) ? serviceIds.filter((x) => x !== id) : [...serviceIds, id]);
  }

  async function pick() {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.7,
    });
    if (!res.canceled) setPhotoUri(res.assets[0].uri);
  }

  async function submit() {
    if (!salonId || editingLoading) return;
    setError(null);
    try {
      await saveStaff({
        ...(editingId ? { id: editingId } : {}),
        salonId,
        displayName: name,
        photoUri,
        inviteEmail: email,
        serviceIds,
      });
      await queryClient.invalidateQueries({ queryKey: ['salon-staff', salonId] });
      await queryClient.invalidateQueries({ queryKey: ['staff-service-ids'] });
      reset();
    } catch (e) {
      setError(e instanceof Error ? e.message : t('errors.unknown'));
    }
  }

  return (
    <ScrollView contentContainerStyle={{ padding: 24, gap: 12 }}>
      {(staff ?? []).length === 0 ? <Text style={s.text}>{t('setup.noStaff')}</Text> : null}
      {(staff ?? []).map((st) => (
        <Pressable
          key={st.id}
          onPress={() => {
            setEditingId(st.id);
            setName(st.display_name);
            setPicked(null);
          }}
        >
          <Text style={[s.text, st.id === editingId && { fontWeight: '700' }]}>{st.display_name}</Text>
        </Pressable>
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
      <Text style={s.text}>{t('setup.staffDoes')}</Text>
      {(services ?? []).map((sv) => (
        <Pressable key={sv.id} onPress={() => toggle(sv.id)} style={{ flexDirection: 'row', gap: 8 }}>
          <Text style={s.text}>{serviceIds.includes(sv.id) ? '[x]' : '[ ]'}</Text>
          <Text style={[s.text, serviceIds.includes(sv.id) && { fontWeight: '700' }]}>{sv.name}</Text>
        </Pressable>
      ))}
      {error ? <Text style={s.error}>{error}</Text> : null}
      <View style={{ gap: 8 }}>
        <Pressable style={s.button} onPress={submit} disabled={editingLoading}>
          <Text style={s.buttonText}>{editingId ? t('setup.save') : t('setup.addStaff')}</Text>
        </Pressable>
        {editingId ? (
          <Pressable onPress={reset}>
            <Text style={s.link}>{t('setup.back')}</Text>
          </Pressable>
        ) : null}
      </View>
    </ScrollView>
  );
}
