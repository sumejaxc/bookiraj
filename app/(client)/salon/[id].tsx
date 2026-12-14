import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { getSalon } from '../../../src/api/salons';
import { Stars } from '../../../src/components/Stars';
import { Button, Photo } from '../../../src/components/ui';
import { formatKm } from '../../../src/lib/format';
import { useTabSpace } from '../../../src/lib/tabSpace';
import { localDateLabel } from '../../../src/lib/time';
import { colors, radius, space, type } from '../../../src/lib/theme';

export default function SalonPage() {
  const { t } = useTranslation();
  const router = useRouter();
  const tabSpace = useTabSpace();
  const { id } = useLocalSearchParams<{ id: string }>();
  const q = useQuery({ queryKey: ['salon', id], queryFn: () => getSalon(id), enabled: !!id });

  if (q.isError) return <View style={s.screen}><Text>{t('setup.loadFailed')}</Text></View>;
  if (!q.data) return <View style={s.screen} />;
  const salon = q.data;

  return (
    <ScrollView style={s.scroll} contentContainerStyle={[s.page, { paddingBottom: space.xxl + tabSpace }]}>
      <Photo uri={salon.coverPhotoUrl} name={salon.name} style={s.hero} />
      <View style={s.body}>
        <Text style={type.title}>{salon.name}</Text>
        {salon.rating ? (
          <View style={s.rating}>
            <Stars value={salon.rating} />
            <Text style={type.strong}>{salon.rating.toFixed(1)}</Text>
            <Text style={type.muted}>{t('reviews.count', { count: salon.reviewCount })}</Text>
          </View>
        ) : null}
        <Text style={type.muted}>{[salon.address, salon.city].filter(Boolean).join(', ')}</Text>
        {salon.phone ? (
          <Pressable accessibilityRole="link" onPress={() => Linking.openURL(`tel:${salon.phone}`)}>
            <Text style={s.phone}>{salon.phone}</Text>
          </Pressable>
        ) : null}
        {salon.description ? <Text style={type.body}>{salon.description}</Text> : null}
        {salon.photos.length > 1 ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm }}>
            {salon.photos.slice(1).map((uri) => (
              <Photo key={uri} uri={uri} name={salon.name} style={s.thumb} />
            ))}
          </ScrollView>
        ) : null}

        <Text style={s.heading}>{t('salons.services')}</Text>
        <View>
          {salon.services.map((sv) => (
            <View key={sv.id} style={s.service}>
              <View style={s.serviceText}>
                <Text style={type.strong}>{sv.name}</Text>
                <Text style={type.muted}>{t('salons.minutes', { count: sv.minutes })}</Text>
                <Text style={type.strong}>{formatKm(sv.price)}</Text>
              </View>
              <Button
                label={t('salons.book')}
                onPress={() =>
                  router.push({ pathname: '/book/[salonId]', params: { salonId: salon.id, serviceId: sv.id, at: String(Date.now()) } })
                }
              />
            </View>
          ))}
        </View>

        <Text style={s.heading}>{t('salons.staff')}</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.lg }}>
          {salon.staff.map((m) => (
            <View key={m.id} style={s.member}>
              <Photo uri={m.photoUrl} name={m.name} style={s.avatar} />
              <Text style={type.muted} numberOfLines={1}>{m.name}</Text>
            </View>
          ))}
        </ScrollView>

        <Text style={s.heading}>{t('reviews.title')}</Text>
        {(salon.reviews ?? []).length === 0 ? <Text style={type.muted}>{t('reviews.none')}</Text> : null}
        {(salon.reviews ?? []).map((r) => (
          <View key={r.id} style={s.review}>
            <View style={s.rating}>
              <Text style={[type.strong, { flex: 1 }]}>{r.author}</Text>
              <Stars value={r.rating} />
            </View>
            {r.comment ? <Text style={type.body}>{r.comment}</Text> : null}
            <Text style={type.muted}>{[localDateLabel(r.createdAt), r.staffName].filter(Boolean).join(', ')}</Text>
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, padding: space.lg, backgroundColor: colors.background },
  scroll: { backgroundColor: colors.background },
  page: { paddingBottom: space.xxl },
  hero: { height: 230 },
  body: { padding: space.lg, gap: space.sm },
  phone: { ...type.strong, color: colors.primary, paddingVertical: space.xs },
  thumb: { width: 120, height: 90, borderRadius: radius.md },
  heading: { ...type.heading, marginTop: space.xl },
  service: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.lg, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  serviceText: { flex: 1, gap: 2 },
  member: { alignItems: 'center', gap: space.xs, width: 72 },
  rating: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  review: { backgroundColor: colors.surface, borderRadius: radius.md, padding: space.lg, gap: space.xs },
  avatar: { width: 64, height: 64, borderRadius: 32 },
});
