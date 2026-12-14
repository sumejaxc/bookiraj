import { useQueryClient } from '@tanstack/react-query';
import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { Field } from '../../../src/components/Field';

import { photoUrl, removeStaff, saveStaff } from '../../../src/api/salonAdmin';
import { Page, Panel } from '../../../src/components/Panel';
import { Button, Chip, Photo } from '../../../src/components/ui';
import { rpcErrorKey } from '../../../src/lib/errors';
import { colors, space, themed, type } from '../../../src/lib/theme';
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

  // Removing asks first: it can't be undone from the app.
  function askRemove() {
    const id = editingId!;
    Alert.alert(t('setup.removeStaffTitle', { name }), t('setup.removeStaffBody'), [
      { text: t('bookings.cancelNo'), style: 'cancel' },
      {
        text: t('setup.removeStaff'),
        style: 'destructive',
        onPress: async () => {
          setError(null);
          try {
            await removeStaff(id);
            reset();
          } catch (e) {
            setError(t(`errors.${rpcErrorKey(e)}`));
          }
          await queryClient.invalidateQueries({ queryKey: ['salon-staff', salonId] });
          await queryClient.invalidateQueries({ queryKey: ['salon', salonId] });
        },
      },
    ]);
  }

  return (
    <Page>
      {(staff ?? []).length === 0 ? <Text style={s.empty}>{t('setup.noStaff')}</Text> : (
        <Panel>
          <View style={s.people}>
            {(staff ?? []).map((st) => (
              <Pressable
                key={st.id}
                accessibilityRole="button"
                accessibilityState={{ selected: st.id === editingId }}
                style={s.person}
                onPress={() => {
                  setEditingId(st.id);
                  setName(st.display_name);
                  setPicked(null);
                }}
              >
                <View style={[s.ring, st.id === editingId && s.ringOn]}>
                  <Photo uri={st.photo_path ? photoUrl(st.photo_path) : null} name={st.display_name} style={s.face} />
                </View>
                <Text style={type.strong}>{st.display_name}</Text>
              </Pressable>
            ))}
          </View>
        </Panel>
      )}

      <Panel title={t(editingId ? 'setup.editStaff' : 'setup.newStaff')}>
        <Field label={t('setup.staffName')} value={name} onChangeText={setName} />
        <Field
          label={t('setup.inviteEmail')}
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
          autoCapitalize="none"
        />
        <Button label={`${photoUri ? '✓ ' : ''}${t('setup.pickPhoto')}`} variant="soft" onPress={pick} />
        <Text style={type.strong}>{t('setup.staffDoes')}</Text>
        <View style={s.chips}>
          {(services ?? []).map((sv) => (
            <Chip key={sv.id} label={sv.name} on={serviceIds.includes(sv.id)} onPress={() => toggle(sv.id)} />
          ))}
        </View>
        {error ? <Text style={s.error}>{error}</Text> : null}
        <Button label={editingId ? t('setup.save') : t('setup.addStaff')} onPress={submit} disabled={editingLoading} />
        {editingId ? <Button label={t('setup.back')} variant="soft" onPress={reset} /> : null}
        {editingId ? <Button label={t('setup.removeStaff')} variant="danger" onPress={askRemove} /> : null}
      </Panel>
    </Page>
  );
}

const s = themed(() => StyleSheet.create({
  empty: { ...type.body, textAlign: 'center', paddingVertical: space.lg },
  people: { flexDirection: 'row', flexWrap: 'wrap', gap: space.lg },
  person: { alignItems: 'center', gap: space.xs },
  ring: { borderRadius: 38, borderWidth: 3, borderColor: 'transparent', padding: 2 },
  ringOn: { borderColor: colors.accent },
  face: { width: 64, height: 64, borderRadius: 32 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  error: { ...type.strong, color: colors.danger },
}));
