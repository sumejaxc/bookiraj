import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { colors } from '../../../src/lib/theme';

import { getSalon } from '../../../src/api/salons';
import { formatKm } from '../../../src/lib/format';

export default function SalonPage() {
  const { t } = useTranslation();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const q = useQuery({ queryKey: ['salon', id], queryFn: () => getSalon(id), enabled: !!id });

  if (q.isError) return <View style={s.screen}><Text>{t('setup.loadFailed')}</Text></View>;
  if (!q.data) return <View style={s.screen} />;
  const salon = q.data;

  return (
    <ScrollView contentContainerStyle={s.screen}>
      <Text style={s.title}>{salon.name}</Text>
      <Text>{[salon.address, salon.city].filter(Boolean).join(', ')}</Text>
      {salon.phone ? <Text>{salon.phone}</Text> : null}
      {salon.description ? <Text>{salon.description}</Text> : null}
      {salon.photos.length > 0 ? (
        <ScrollView horizontal contentContainerStyle={{ gap: 8 }}>
          {salon.photos.map((uri) => (
            <Image key={uri} source={{ uri }} style={s.photo} />
          ))}
        </ScrollView>
      ) : null}

      <Text style={s.heading}>{t('salons.services')}</Text>
      {salon.services.map((sv) => (
        <View key={sv.id} style={s.row}>
          <View style={{ flex: 1 }}>
            <Text style={s.bold}>{sv.name}</Text>
            <Text>{formatKm(sv.price)} · {t('salons.minutes', { count: sv.minutes })}</Text>
          </View>
          <Pressable
            style={s.button}
            onPress={() =>
              router.push({ pathname: '/book/[salonId]', params: { salonId: salon.id, serviceId: sv.id, at: String(Date.now()) } })
            }
          >
            <Text style={s.buttonText}>{t('salons.book')}</Text>
          </Pressable>
        </View>
      ))}

      <Text style={s.heading}>{t('salons.staff')}</Text>
      {salon.staff.map((m) => (
        <View key={m.id} style={s.row}>
          {m.photoUrl ? <Image source={{ uri: m.photoUrl }} style={s.avatar} /> : null}
          <Text>{m.name}</Text>
        </View>
      ))}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  screen: { padding: 16, gap: 8, backgroundColor: colors.background },
  title: { fontSize: 24, fontWeight: '700', color: colors.text },
  heading: { fontSize: 18, fontWeight: '600', marginTop: 12, color: colors.text },
  photo: { width: 220, height: 150, borderRadius: 8, backgroundColor: '#eee' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 4 },
  bold: { fontWeight: '600', color: colors.text },
  avatar: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#eee' },
  button: { backgroundColor: colors.primary, borderRadius: 8, paddingHorizontal: 14, paddingVertical: 8 },
  buttonText: { color: '#fff', fontWeight: '600' },
});
