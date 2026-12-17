import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { getSalon, listStaffPhotos } from '../../../src/api/salons';
import { ScreenHeader } from '../../../src/components/ScreenHeader';
import { Stars } from '../../../src/components/Stars';
import { Button, Photo } from '../../../src/components/ui';
import { colors, radius, space, type, themed } from '../../../src/lib/theme';
import { formatKm } from '../../../src/lib/format';
import { priceFor } from '../../../src/lib/pricing';
import { localDateLabel } from '../../../src/lib/time';

// One hairdresser: their work, what clients say about them, and booking them.
export default function StaffPage() {
  const { t } = useTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { id, salonId } = useLocalSearchParams<{ id: string; salonId: string }>();
  const salonQ = useQuery({ queryKey: ['salon', salonId], queryFn: () => getSalon(salonId), enabled: !!salonId });
  const photos = useQuery({ queryKey: ['staff-photos', id], queryFn: () => listStaffPhotos(id), enabled: !!id });

  const salon = salonQ.data;
  const member = salon?.staff.find((m) => m.id === id);
  const header = <ScreenHeader title={salon?.name ?? ''} onBack={() => (router.canGoBack() ? router.back() : router.replace('/'))} />;
  if (salonQ.isError) return <View style={s.screen}>{header}<Text style={s.failed}>{t('setup.loadFailed')}</Text></View>;
  if (!salon || !member) return <View style={s.screen}>{header}</View>;

  const reviews = (salon.reviews ?? []).filter((r) => r.staffId === id && r.staffRating);

  return (
    <View style={s.screen}>
      {header}
      <ScrollView contentContainerStyle={s.page}>
        <View style={s.who}>
          <Photo uri={member.photoUrl} name={member.name} style={s.avatar} />
          <Text style={type.title}>{member.name}</Text>
          {member.rating ? (
            <View style={s.rating}>
              <Stars value={member.rating} />
              <Text style={type.strong}>{member.rating.toFixed(1)}</Text>
              <Text style={type.muted}>{t('reviews.count', { count: reviews.length })}</Text>
            </View>
          ) : null}
        </View>

        {salon.priceMode === 'worker' && member.serviceIds.length ? (
          <>
            <Text style={s.heading}>{t('priceMode.pricesAt', { name: member.name })}</Text>
            {salon.services.filter((x) => member.serviceIds.includes(x.id)).map((x) => (
              <View key={x.id} style={s.priceRow}>
                <Text style={[type.body, { flex: 1 }]}>{x.name}</Text>
                <Text style={type.strong}>{formatKm(priceFor(x, member))}</Text>
              </View>
            ))}
          </>
        ) : null}

        <Text style={s.heading}>{t('staff.work')}</Text>
        {photos.data && photos.data.length === 0 ? <Text style={type.muted}>{t('staff.noWork')}</Text> : null}
        <View style={s.grid}>
          {(photos.data ?? []).map((p) => (
            <Photo key={p.id} uri={p.url} name={member.name} style={s.work} />
          ))}
        </View>

        <Text style={s.heading}>{t('reviews.title')}</Text>
        {reviews.length === 0 ? <Text style={type.muted}>{t('reviews.none')}</Text> : null}
        {reviews.map((r) => (
          <View key={r.id} style={s.review}>
            <View style={s.rating}>
              <Text style={[type.strong, { flex: 1 }]}>{r.author}</Text>
              <Stars value={r.staffRating!} />
            </View>
            {r.staffComment ? <Text style={type.body}>{r.staffComment}</Text> : null}
            <Text style={type.muted}>{localDateLabel(r.createdAt)}</Text>
          </View>
        ))}
      </ScrollView>

      <View style={[s.bar, { paddingBottom: insets.bottom + space.md }]}>
        <Button
          label={t('staff.book', { name: member.name })}
          onPress={() => router.push({ pathname: '/book/[salonId]', params: { salonId: salon.id, staffId: member.id, at: String(Date.now()) } })}
        />
      </View>
    </View>
  );
}

const s = themed(() => StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  failed: { ...type.body, padding: space.lg },
  page: { padding: space.lg, gap: space.sm },
  who: { alignItems: 'center', gap: space.sm },
  avatar: { width: 120, height: 120, borderRadius: 60 },
  rating: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  heading: { ...type.heading, marginTop: space.xl },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  work: { width: '48%', flexGrow: 1, aspectRatio: 1, borderRadius: radius.lg },
  priceRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, backgroundColor: colors.surface, borderRadius: radius.md, padding: space.lg },
  review: { backgroundColor: colors.surface, borderRadius: radius.md, padding: space.lg, gap: space.xs },
  bar: { padding: space.lg, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
}));
