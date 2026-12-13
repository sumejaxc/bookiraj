import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { colors } from '../../src/lib/theme';

import { listCities, listSalons } from '../../src/api/salons';

export default function Salons() {
  const { t } = useTranslation();
  const router = useRouter();
  const [city, setCity] = useState<string | undefined>();
  const cities = useQuery({ queryKey: ['cities'], queryFn: listCities });
  const salons = useQuery({ queryKey: ['salons', city ?? null], queryFn: () => listSalons(city) });

  return (
    <View style={s.screen}>
      <ScrollView horizontal style={s.chips} contentContainerStyle={{ gap: 8 }}>
        <Pressable onPress={() => setCity(undefined)} style={[s.chip, !city && s.chipOn]}>
          <Text style={!city ? s.chipOnText : undefined}>{t('salons.allCities')}</Text>
        </Pressable>
        {(cities.data ?? []).map((c) => (
          <Pressable key={c} onPress={() => setCity(c)} style={[s.chip, city === c && s.chipOn]}>
            <Text style={city === c ? s.chipOnText : undefined}>{c}</Text>
          </Pressable>
        ))}
      </ScrollView>
      {salons.isError ? (
        <Text>{t('setup.loadFailed')}</Text>
      ) : salons.data && salons.data.length === 0 ? (
        <Text>{t('salons.empty')}</Text>
      ) : (
        <ScrollView contentContainerStyle={{ gap: 12 }}>
          {(salons.data ?? []).map((sal) => (
            <Pressable
              key={sal.id}
              style={s.card}
              onPress={() => router.push({ pathname: '/salon/[id]', params: { id: sal.id } })}
            >
              {sal.coverPhotoUrl ? <Image source={{ uri: sal.coverPhotoUrl }} style={s.cover} /> : null}
              <Text style={s.name}>{sal.name}</Text>
              <Text>{[sal.address, sal.city].filter(Boolean).join(', ')}</Text>
            </Pressable>
          ))}
        </ScrollView>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, padding: 16, gap: 12, backgroundColor: colors.background },
  chips: { flexGrow: 0 },
  chip: { borderWidth: 1, borderColor: colors.border, borderRadius: 16, paddingHorizontal: 12, paddingVertical: 6 },
  chipOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipOnText: { color: '#fff' },
  card: { borderWidth: 1, borderColor: colors.border, borderRadius: 8, overflow: 'hidden', padding: 12, gap: 4 },
  cover: { height: 140, marginHorizontal: -12, marginTop: -12, backgroundColor: '#eee' },
  name: { fontSize: 18, fontWeight: '600', color: colors.text },
});
