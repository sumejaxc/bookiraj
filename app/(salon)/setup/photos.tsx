import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, Text, View } from 'react-native';

import { addPhoto, photoUrl, removePhoto } from '../../../src/api/salonAdmin';
import { formStyles as s } from '../../../src/features/auth/styles';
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

  return (
    <ScrollView contentContainerStyle={{ padding: 24, gap: 12 }}>
      {(data ?? []).length === 0 ? <Text style={s.text}>{t('setup.noPhotos')}</Text> : null}
      {(data ?? []).map((p) => (
        <View key={p.id} style={{ gap: 4 }}>
          <Image source={{ uri: photoUrl(p.path) }} style={{ width: '100%', aspectRatio: 4 / 3, borderRadius: 8 }} />
          <Pressable onPress={() => remove(p.id)}>
            <Text style={s.link}>{t('setup.removePhoto')}</Text>
          </Pressable>
        </View>
      ))}
      {error ? <Text style={s.error}>{error}</Text> : null}
      <Pressable style={s.button} onPress={add}>
        <Text style={s.buttonText}>{t('setup.addPhoto')}</Text>
      </Pressable>
    </ScrollView>
  );
}
