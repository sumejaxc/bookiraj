import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';

import { addStaffPhoto, photoUrl, removeStaff, removeStaffPhoto, saveStaff } from '../../../src/api/salonAdmin';
import { Field } from '../../../src/components/Field';
import { Page, Panel } from '../../../src/components/Panel';
import { usePhotoCropper } from '../../../src/components/PhotoCropper';
import { SaveFooter, SavedToast, useFooterSpace, useUnsavedGuard } from '../../../src/components/SaveForm';
import { Button, Chip, Photo } from '../../../src/components/ui';
import { useMode } from '../../../src/features/mode/useMode';
import { useSalonServices, useStaffServiceIds } from '../../../src/features/setup/queries';
import { TimeOffPanel } from '../../../src/features/setup/TimeOffPanel';
import { useSalonStaff } from '../../../src/features/setup/useSalonRole';
import { rpcErrorKey } from '../../../src/lib/errors';
import { supabase } from '../../../src/lib/supabase';
import { colors, radius, space, themed, type } from '../../../src/lib/theme';

// One hairdresser on one page: their photo, who they are, what they do, their work, and when they are away.
export default function Worker() {
  const { t } = useTranslation();
  const router = useRouter();
  const queryClient = useQueryClient();
  const cropper = usePhotoCropper();
  const footerSpace = useFooterSpace();
  const { salonId } = useMode();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const editingId = id && id !== 'new' ? id : null;

  const { data: staff } = useSalonStaff(salonId);
  const person = (staff ?? []).find((x) => x.id === editingId);
  const { data: services } = useSalonServices(salonId);
  const { data: currentIds } = useStaffServiceIds(editingId);

  const [name, setName] = useState<string | null>(null);
  const [email, setEmail] = useState('');
  const [photoUri, setPhotoUri] = useState<string | undefined>();
  const [picked, setPicked] = useState<string[] | null>(null);
  // Pictures of their work chosen before the person exists; saved together with them.
  const [newWork, setNewWork] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [savedAt, setSavedAt] = useState<number | null>(null);

  const shownName = name ?? person?.display_name ?? '';
  const serviceIds = picked ?? (editingId ? currentIds : []) ?? [];
  const loadingServices = !!editingId && picked === null && currentIds === undefined;
  const sameServices = picked === null || (currentIds ?? []).length === picked.length && picked.every((x) => (currentIds ?? []).includes(x));
  const dirty = editingId
    ? (name !== null && name !== person?.display_name) || email.trim() !== '' || !!photoUri || !sameServices
    : shownName.trim() !== '' || !!photoUri || picked !== null || email.trim() !== '' || newWork.length > 0;
  useUnsavedGuard(dirty);

  const workKey = ['worker-work', editingId];
  const work = useQuery({
    queryKey: workKey,
    enabled: !!editingId,
    queryFn: async () => {
      const { data, error: e } = await supabase.from('staff_photos').select('id, path').eq('staff_id', editingId as string).order('created_at', { ascending: false });
      if (e) throw e;
      return data;
    },
  });

  async function changePhoto() {
    const uri = await cropper.pick({ aspect: 1, round: true });
    if (uri) setPhotoUri(uri);
  }

  async function addWork() {
    setError(null);
    try {
      const uri = await cropper.pick({ aspect: 1 });
      if (!uri) return;
      if (!editingId) return setNewWork((cur) => [...cur, uri]);
      await addStaffPhoto(salonId!, editingId, uri);
      await queryClient.invalidateQueries({ queryKey: workKey });
    } catch (e) {
      setError(e instanceof Error ? e.message : t('errors.unknown'));
    }
  }

  async function dropWork(photoId: string) {
    try {
      await removeStaffPhoto(photoId);
      await queryClient.invalidateQueries({ queryKey: workKey });
    } catch (e) {
      setError(e instanceof Error ? e.message : t('errors.unknown'));
    }
  }

  async function save() {
    if (!salonId || busy || loadingServices) return;
    setError(null);
    setBusy(true);
    try {
      const staffId = await saveStaff({
        ...(editingId ? { id: editingId } : {}),
        salonId,
        displayName: shownName,
        photoUri,
        inviteEmail: email,
        serviceIds,
      });
      for (const uri of newWork) await addStaffPhoto(salonId, staffId, uri);
      await queryClient.invalidateQueries({ queryKey: ['salon-staff', salonId] });
      await queryClient.invalidateQueries({ queryKey: ['staff-service-ids'] });
      await queryClient.invalidateQueries({ queryKey: ['salon', salonId] });
      if (!editingId) return router.back();
      setPhotoUri(undefined);
      setEmail('');
      setName(null);
      setPicked(null);
      setSavedAt(Date.now());
    } catch (e) {
      setError(e instanceof Error ? e.message : t('errors.unknown'));
    } finally {
      setBusy(false);
    }
  }

  // Removing asks first: it can't be undone from the app.
  function askRemove() {
    Alert.alert(t('setup.removeStaffTitle', { name: shownName }), t('setup.removeStaffBody'), [
      { text: t('bookings.cancelNo'), style: 'cancel' },
      {
        text: t('setup.removeStaff'),
        style: 'destructive',
        onPress: async () => {
          setError(null);
          try {
            await removeStaff(editingId!);
            await queryClient.invalidateQueries({ queryKey: ['salon-staff', salonId] });
            await queryClient.invalidateQueries({ queryKey: ['salon', salonId] });
            router.back();
          } catch (e) {
            setError(t(`errors.${rpcErrorKey(e)}`));
          }
        },
      },
    ]);
  }

  const toggle = (sid: string) => setPicked(serviceIds.includes(sid) ? serviceIds.filter((x) => x !== sid) : [...serviceIds, sid]);
  const face = photoUri ?? (person?.photo_path ? photoUrl(person.photo_path) : null);

  return (
    <View style={{ flex: 1 }}>
      <Page contentContainerStyle={{ paddingBottom: footerSpace }}>
        <View style={s.top}>
          <Pressable accessibilityRole="button" accessibilityLabel={t('setup.pickPhoto')} onPress={changePhoto} style={s.avatarWrap}>
            <Photo uri={face} name={shownName || '?'} style={s.avatar} />
            <View style={s.camera}><Text style={s.cameraText}>＋</Text></View>
          </Pressable>
          <Text style={s.change}>{face ? t('setup.changePhoto') : t('setup.pickPhoto')}</Text>
        </View>

        <Panel>
          <Field label={t('setup.staffName')} value={shownName} onChangeText={setName} />
          <Field label={t('setup.inviteEmail')} value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" />
        </Panel>

        <Panel title={t('setup.staffDoes')}>
          <View style={s.chips}>
            {(services ?? []).map((sv) => <Chip key={sv.id} label={sv.name} on={serviceIds.includes(sv.id)} onPress={() => toggle(sv.id)} />)}
          </View>
        </Panel>

        <Panel title={t('setup.workTitle')}>
          <Text style={type.muted}>{t('setup.workHint')}</Text>
          <View style={s.grid}>
            {(work.data ?? []).map((p) => (
              <View key={p.id} style={s.tile}>
                <Image source={{ uri: photoUrl(p.path) }} style={s.image} />
                <Pressable accessibilityRole="button" accessibilityLabel={t('setup.removePhoto')} hitSlop={8} style={s.x} onPress={() => dropWork(p.id)}>
                  <Text style={s.xText}>✕</Text>
                </Pressable>
              </View>
            ))}
            {newWork.map((uri) => (
              <View key={uri} style={s.tile}>
                <Image source={{ uri }} style={s.image} />
                <Pressable accessibilityRole="button" accessibilityLabel={t('setup.removePhoto')} hitSlop={8} style={s.x} onPress={() => setNewWork((cur) => cur.filter((u) => u !== uri))}>
                  <Text style={s.xText}>✕</Text>
                </Pressable>
              </View>
            ))}
            <Pressable accessibilityRole="button" accessibilityLabel={t('setup.addWork')} style={[s.tile, s.add]} onPress={addWork}>
              <Text style={s.addPlus}>＋</Text>
              <Text style={type.muted}>{t('setup.addWork')}</Text>
            </Pressable>
          </View>
        </Panel>

        {editingId ? <TimeOffPanel staffId={editingId} /> : null}

        {error ? <Text style={s.error}>{error}</Text> : null}
        {editingId ? <Button label={t('setup.removeStaff')} variant="danger" onPress={askRemove} /> : null}
      </Page>
      <SaveFooter dirty={dirty} busy={busy} disabled={loadingServices || shownName.trim() === ''} onSave={save} />
      <SavedToast savedAt={savedAt} />
      {cropper.element}
    </View>
  );
}

const s = themed(() => StyleSheet.create({
  top: { alignItems: 'center', gap: space.sm, paddingVertical: space.md },
  avatarWrap: { width: 112, height: 112 },
  avatar: { width: 112, height: 112, borderRadius: 56 },
  camera: { position: 'absolute', right: 0, bottom: 0, width: 36, height: 36, borderRadius: 18, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: colors.page },
  cameraText: { fontSize: 20, fontWeight: '800', color: colors.onAccent, lineHeight: 22 },
  change: { ...type.strong, color: colors.primary },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  tile: { width: '31.5%', aspectRatio: 1 },
  image: { width: '100%', height: '100%', borderRadius: radius.md },
  x: { position: 'absolute', top: 4, right: 4, width: 28, height: 28, borderRadius: 14, backgroundColor: 'rgba(0, 0, 0, 0.6)', alignItems: 'center', justifyContent: 'center' },
  xText: { color: '#fff', fontWeight: '700' },
  add: { borderRadius: radius.md, borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.primary, alignItems: 'center', justifyContent: 'center', gap: 2 },
  addPlus: { fontSize: 26, color: colors.primary, lineHeight: 28 },
  error: { ...type.strong, color: colors.danger },
}));
