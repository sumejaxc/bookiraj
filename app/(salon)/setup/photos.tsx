import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { addPhoto, addStaffPhoto, photoUrl, removePhoto, removeStaffPhoto } from '../../../src/api/salonAdmin';
import { Page, Panel } from '../../../src/components/Panel';
import { Button } from '../../../src/components/ui';
import { colors, radius, space, themed, type } from '../../../src/lib/theme';
import { useSalonStaff } from '../../../src/features/setup/useSalonRole';
import { useMode } from '../../../src/features/mode/useMode';
import { supabase } from '../../../src/lib/supabase';

export default function Photos() {
  const { t } = useTranslation();
  const { salonId } = useMode();
  const queryClient = useQueryClient();
  const [error, setError] = useState<string | null>(null);
  const key = ['salon-photos', salonId];

  const { data } = useQuery({
    queryKey: key,
    enabled: !!salonId,
    queryFn: async () => {
      const { data: rows, error: e } = await supabase
        .from('salon_photos')
        .select('id, path')
        .eq('salon_id', salonId as string)
        .order('position');
      if (e) throw e;
      return rows;
    },
  });

  const { data: staff } = useSalonStaff(salonId);
  const workKey = ['salon-work', salonId];
  const work = useQuery({
    queryKey: workKey,
    enabled: !!staff?.length,
    queryFn: async () => {
      const { data: rows, error: e } = await supabase
        .from('staff_photos')
        .select('id, staff_id, path')
        .in('staff_id', staff!.map((x) => x.id))
        .order('created_at', { ascending: false });
      if (e) throw e;
      return rows;
    },
  });

  async function changeWork(staffId: string | null, photoId?: string) {
    if (!salonId) return;
    setError(null);
    try {
      if (photoId) await removeStaffPhoto(photoId);
      else {
        const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.7 });
        if (res.canceled) return;
        await addStaffPhoto(salonId, staffId!, res.assets[0].uri);
      }
      await queryClient.invalidateQueries({ queryKey: workKey });
    } catch (e) {
      setError(e instanceof Error ? e.message : t('errors.unknown'));
    }
  }

  async function add() {
    if (!salonId) return;
    setError(null);
    try {
      const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.7 });
      if (res.canceled) return;
      await addPhoto(salonId, res.assets[0].uri);
      await queryClient.invalidateQueries({ queryKey: key });
    } catch (e) {
      setError(e instanceof Error ? e.message : t('errors.unknown'));
    }
  }

  async function remove(id: string) {
    setError(null);
    try {
      await removePhoto(id);
      await queryClient.invalidateQueries({ queryKey: key });
    } catch (e) {
      setError(e instanceof Error ? e.message : t('errors.unknown'));
    }
  }

  const tile = (id: string, path: string, onRemove: () => void) => (
    <View key={id} style={s.tile}>
      <Image source={{ uri: photoUrl(path) }} style={s.image} />
      <Pressable accessibilityRole="button" accessibilityLabel={t('setup.removePhoto')} hitSlop={8} style={s.remove} onPress={onRemove}>
        <Text style={s.removeText}>✕</Text>
      </Pressable>
    </View>
  );

  return (
    <Page>
      {error ? <Text style={s.error}>{error}</Text> : null}
      <Panel title={t('setup.salonPhotos')}>
        {(data ?? []).length === 0 ? <Text style={type.muted}>{t('setup.noPhotos')}</Text> : null}
        <View style={s.grid}>{(data ?? []).map((p) => tile(p.id, p.path, () => remove(p.id)))}</View>
        <Button label={t('setup.addPhoto')} onPress={add} />
      </Panel>

      {(staff ?? []).map((m) => (
        <Panel key={m.id} title={t('setup.workOf', { name: m.display_name })}>
          <View style={s.grid}>
            {(work.data ?? []).filter((p) => p.staff_id === m.id).map((p) => tile(p.id, p.path, () => changeWork(null, p.id)))}
          </View>
          <Button label={t('setup.addWork')} variant="soft" onPress={() => changeWork(m.id)} />
        </Panel>
      ))}
    </Page>
  );
}

const s = themed(() => StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  tile: { width: '31.5%', aspectRatio: 1 },
  image: { width: '100%', height: '100%', borderRadius: radius.md },
  remove: { position: 'absolute', top: 4, right: 4, width: 28, height: 28, borderRadius: 14, backgroundColor: 'rgba(0, 0, 0, 0.6)', alignItems: 'center', justifyContent: 'center' },
  removeText: { color: '#ffffff', fontWeight: '700' },
  error: { ...type.strong, color: colors.danger },
}));
