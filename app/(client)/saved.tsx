import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { listSalons } from '../../src/api/salons';
import { ScreenHeader } from '../../src/components/ScreenHeader';
import { Button, Photo } from '../../src/components/ui';
import { SaveButton } from '../../src/features/favourites/SaveButton';
import { useFavourites } from '../../src/features/favourites/useFavourites';
import { colors, radius, space, themed, type } from '../../src/lib/theme';

export default function Saved() {
  const { t } = useTranslation();
  const router = useRouter();
  const { ids, loading } = useFavourites();
  const q = useQuery({ queryKey: ['salons', null], queryFn: () => listSalons() });
  // Latest saved first, as the ids come.
  const salons = ids.flatMap((id) => q.data?.filter((x) => x.id === id) ?? []);

  return (
    <View style={s.screen}>
      <ScreenHeader title={t('saved.title')} background={colors.page} onBack={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
      <ScrollView contentContainerStyle={s.page}>
        {q.isError ? <Text style={s.note}>{t('setup.loadFailed')}</Text> : null}
        {!loading && q.data && salons.length === 0 ? (
          <View style={s.empty}>
            <Text style={s.note}>{t('saved.empty')}</Text>
            <Button label={t('bookings.find')} onPress={() => router.replace('/')} />
          </View>
        ) : null}
        {salons.map((x) => (
          <View key={x.id}>
            <Pressable accessibilityRole="button" style={s.card} onPress={() => router.push({ pathname: '/salon/[id]', params: { id: x.id } })}>
              <Photo uri={x.coverPhotoUrl} name={x.name} style={s.cover} />
              <View style={s.body}>
                <Text style={type.heading}>{x.name}</Text>
                <Text style={type.muted}>{[x.address, x.city].filter(Boolean).join(', ')}</Text>
              </View>
            </Pressable>
            <SaveButton salonId={x.id} name={x.name} style={s.heart} />
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

const s = themed(() => StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.page },
  page: { padding: space.lg, gap: space.md },
  card: { backgroundColor: colors.background, borderRadius: radius.lg, overflow: 'hidden' },
  cover: { width: '100%', height: 150 },
  body: { padding: space.lg, gap: 2 },
  heart: { position: 'absolute', top: space.md, right: space.md },
  empty: { gap: space.md, paddingTop: space.xl },
  note: { ...type.body, textAlign: 'center' },
}));
