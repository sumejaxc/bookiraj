import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { listDeals, listSalons, type Deal, type SalonSummary } from '../../../src/api/salons';
import { CategoryTiles } from '../../../src/components/CategoryTiles';
import { Stars } from '../../../src/components/Stars';
import { Photo } from '../../../src/components/ui';
import { useOnboarding } from '../../../src/features/auth/useProfilePhone';
import { useSession } from '../../../src/features/auth/useSession';
import { useFavourites } from '../../../src/features/favourites/useFavourites';
import { distanceKm, useLocation } from '../../../src/features/location/useLocation';
import { CATEGORIES } from '../../../src/lib/categories';
import { formatKm } from '../../../src/lib/format';
import { recentSalons } from '../../../src/lib/recent';
import { useTabSpace } from '../../../src/lib/tabSpace';
import { colors, fonts, radius, space, themed, type } from '../../../src/lib/theme';

const whole = (amount: number) => formatKm(amount).replace(',00', '');

// What to book, for someone with no salon in mind. Not a stack of identical rows:
// your own salons as small faces, one big offer, ways in by kind, then the rest.
export default function Discover() {
  const { t } = useTranslation();
  const router = useRouter();
  const tabSpace = useTabSpace();
  const { session } = useSession();
  const interests = useOnboarding(session?.user.id ?? null).interests ?? [];
  const location = useLocation();
  const { ids: saved } = useFavourites();
  const deals = useQuery({ queryKey: ['deals'], queryFn: listDeals });
  const salons = useQuery({ queryKey: ['salons', null], queryFn: () => listSalons() });
  const recent = useQuery({ queryKey: ['recent'], queryFn: recentSalons });

  const all = salons.data ?? [];
  const find = (id: string) => all.find((x) => x.id === id);
  const open = (id: string) => router.push({ pathname: '/salon/[id]', params: { id } });
  const best = (a: SalonSummary, b: SalonSummary) => (b.rating ?? 0) - (a.rating ?? 0);
  const km = (x: SalonSummary) =>
    location.point && x.latitude != null && x.longitude != null
      ? t('discover.km', { km: distanceKm(location.point, { latitude: x.latitude, longitude: x.longitude }).toFixed(1) })
      : null;

  // Saved first, then the ones opened lately, each once.
  const yours = [...new Set([...saved, ...(recent.data ?? [])])].flatMap((id) => find(id) ?? []);
  const [hero, ...moreDeals] = deals.data ?? [];
  const forYou = all.filter((x) => (x.categories ?? []).some((c) => interests.includes(c))).sort(best).slice(0, 5);
  const top = all.filter((x) => (x.reviewCount ?? 0) > 0).sort(best).slice(0, 5);
  const nothing = deals.data && salons.data && !hero && !forYou.length && !top.length && !yours.length;
  // Kinds the visitor likes first.
  const order = [...CATEGORIES].sort((a, b) => Number(interests.includes(b)) - Number(interests.includes(a)));

  return (
    <ScrollView style={s.fill} contentContainerStyle={{ paddingVertical: space.lg, paddingBottom: space.xxl + tabSpace, gap: space.xl }}>
      {yours.length ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.faces}>
          {yours.map((x) => (
            <Pressable key={x.id} accessibilityRole="button" accessibilityLabel={x.name} style={s.face} onPress={() => open(x.id)}>
              <View>
                <Photo uri={x.coverPhotoUrl} name={x.name} style={s.round} />
                {saved.includes(x.id) ? (
                  <View style={s.badge}><SymbolView name={{ ios: 'heart.fill', android: 'favorite', web: 'favorite' }} size={11} tintColor={colors.danger} /></View>
                ) : null}
              </View>
              <Text style={s.faceName} numberOfLines={1}>{x.name}</Text>
            </Pressable>
          ))}
        </ScrollView>
      ) : null}

      {hero ? <Hero deal={hero} cover={find(hero.salonId)?.coverPhotoUrl ?? null} onPress={() => open(hero.salonId)} /> : null}

      <View style={s.section}>
        <Text style={[type.heading, s.pad]}>{t('discover.browse')}</Text>
        <CategoryTiles row order={order} selected={[]} onToggle={(c) => router.navigate({ pathname: '/', params: { category: c, at: String(Date.now()) } })} />
      </View>

      {moreDeals.length ? (
        <View style={s.section}>
          <Text style={[type.heading, s.pad]}>{t('discover.more')}</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.strip}>
            {moreDeals.map((d) => <DealCard key={d.id} deal={d} cover={find(d.salonId)?.coverPhotoUrl ?? null} onPress={() => open(d.salonId)} />)}
          </ScrollView>
        </View>
      ) : null}

      {forYou.length ? (
        <View style={s.section}>
          <Text style={[type.heading, s.pad]}>{t('discover.forYou')}</Text>
          <View style={s.pad}>
            <Feature salon={forYou[0]} km={km(forYou[0])} onPress={() => open(forYou[0].id)} />
            <View style={s.grid}>
              {forYou.slice(1).map((x) => (
                <Pressable key={x.id} accessibilityRole="button" accessibilityLabel={x.name} style={s.cell} onPress={() => open(x.id)}>
                  <Photo uri={x.coverPhotoUrl} name={x.name} style={s.cellPhoto} />
                  <Text style={type.strong} numberOfLines={1}>{x.name}</Text>
                  <Text style={type.muted} numberOfLines={1}>{[km(x), x.city].filter(Boolean).join(', ')}</Text>
                </Pressable>
              ))}
            </View>
          </View>
        </View>
      ) : null}

      {top.length ? (
        <View style={s.section}>
          <Text style={[type.heading, s.pad]}>{t('discover.top')}</Text>
          <View style={s.pad}>
            {top.map((x, i) => (
              <Pressable key={x.id} accessibilityRole="button" accessibilityLabel={x.name} style={s.rank} onPress={() => open(x.id)}>
                <Text style={s.place}>{i + 1}</Text>
                <Photo uri={x.coverPhotoUrl} name={x.name} style={s.thumb} />
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={type.strong} numberOfLines={1}>{x.name}</Text>
                  {x.rating ? (
                    <View style={s.rating}>
                      <Stars value={x.rating} size={13} />
                      <Text style={type.muted}>{`${x.rating.toFixed(1)} (${x.reviewCount})`}</Text>
                    </View>
                  ) : null}
                  <Text style={type.muted} numberOfLines={1}>{[km(x), x.city].filter(Boolean).join(', ')}</Text>
                </View>
              </Pressable>
            ))}
          </View>
        </View>
      ) : null}

      {nothing ? <Text style={s.empty}>{t('discover.empty')}</Text> : null}
    </ScrollView>
  );
}

// The biggest saving, shown big: the salon's photo under the purple, the amount as the headline.
function Hero({ deal: d, cover, onPress }: { deal: Deal; cover: string | null; onPress: () => void }) {
  const { t } = useTranslation();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${d.name}: ${d.salonName}`} style={s.hero} onPress={onPress}>
      <Photo uri={cover} name={d.salonName} style={StyleSheet.absoluteFill} />
      <View style={s.veil} />
      <Text style={s.heroLabel}>{t('discover.best')}</Text>
      <Text style={s.heroSaving} accessibilityLabel={t('discover.save', { amount: whole(d.saving) })}>{`−${whole(d.saving)}`}</Text>
      <Text style={s.heroName} numberOfLines={1}>{d.name}</Text>
      <Text style={s.heroWhat} numberOfLines={1}>{d.services.join(', ')}</Text>
      <View style={s.heroFoot}>
        <Text style={s.heroWhere} numberOfLines={1}>{[d.salonName, d.city].filter(Boolean).join(', ')}</Text>
        <Text style={s.heroPrice}>{formatKm(d.price)}</Text>
      </View>
    </Pressable>
  );
}

function Feature({ salon: x, km, onPress }: { salon: SalonSummary; km: string | null; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={x.name} style={s.feature} onPress={onPress}>
      <Photo uri={x.coverPhotoUrl} name={x.name} style={StyleSheet.absoluteFill} />
      <View style={s.band}>
        <Text style={s.featureName} numberOfLines={1}>{x.name}</Text>
        <Text style={s.featureWhere} numberOfLines={1}>
          {[x.rating ? `★ ${x.rating.toFixed(1)}` : null, km, x.city].filter(Boolean).join('   ')}
        </Text>
      </View>
    </Pressable>
  );
}

function DealCard({ deal: d, cover, onPress }: { deal: Deal; cover: string | null; onPress: () => void }) {
  const { t } = useTranslation();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${d.name}: ${d.salonName}`} style={s.deal} onPress={onPress}>
      <Photo uri={cover} name={d.salonName} style={StyleSheet.absoluteFill} />
      <View style={s.veil} />
      <Text style={s.saving}>{t('discover.save', { amount: formatKm(d.saving) })}</Text>
      <Text style={s.dealName} numberOfLines={2}>{d.name}</Text>
      <Text style={s.dealWhat} numberOfLines={1}>{d.services.join(', ')}</Text>
      <View style={s.priceRow}>
        <Text style={s.price}>{formatKm(d.price)}</Text>
        <Text style={s.worth}>{formatKm(d.worth)}</Text>
      </View>
      <View style={s.rule} />
      <Text style={s.where} numberOfLines={1}>{[d.salonName, d.city].filter(Boolean).join(', ')}</Text>
    </Pressable>
  );
}

const s = themed(() => StyleSheet.create({
  fill: { flex: 1, backgroundColor: colors.page },
  section: { gap: space.md },
  pad: { paddingHorizontal: space.lg, gap: space.md },
  empty: { ...type.body, textAlign: 'center', padding: space.xl },

  faces: { gap: space.md, paddingHorizontal: space.lg },
  face: { width: 72, alignItems: 'center', gap: 6 },
  round: { width: 68, height: 68, borderRadius: 34, borderWidth: 3, borderColor: colors.accent },
  badge: { position: 'absolute', right: -2, bottom: -2, width: 22, height: 22, borderRadius: 11, backgroundColor: colors.background, alignItems: 'center', justifyContent: 'center' },
  faceName: { fontSize: 12, fontWeight: '600', color: colors.text },

  hero: { marginHorizontal: space.lg, minHeight: 300, borderRadius: 32, overflow: 'hidden', padding: space.xl, justifyContent: 'flex-end' },
  veil: { ...StyleSheet.absoluteFill as object, backgroundColor: 'rgba(60, 28, 88, 0.74)' },
  heroLabel: { alignSelf: 'flex-start', overflow: 'hidden', backgroundColor: colors.accent, color: colors.onAccent, borderRadius: radius.sm, paddingHorizontal: space.md, paddingVertical: 4, fontWeight: '800' },
  heroSaving: { fontFamily: fonts.display, fontSize: 84, lineHeight: 92, color: colors.accent },
  heroName: { fontFamily: fonts.display, fontSize: 26, lineHeight: 30, color: colors.onBrand },
  heroWhat: { fontSize: 15, color: colors.onBrand, opacity: 0.8, marginTop: 2 },
  heroFoot: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: space.md, marginTop: space.lg, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.25)', paddingTop: space.md },
  heroWhere: { flex: 1, fontSize: 14, fontWeight: '700', color: colors.onBrand },
  heroPrice: { fontFamily: fonts.display, fontSize: 24, color: colors.onBrand },

  strip: { gap: space.md, paddingHorizontal: space.lg, paddingTop: space.xs, paddingBottom: space.lg },
  deal: { width: 260, overflow: 'hidden', backgroundColor: colors.brand, borderRadius: 24, padding: space.lg, gap: space.sm, boxShadow: '0 10px 24px rgba(33, 26, 41, 0.18)' },
  saving: { alignSelf: 'flex-start', overflow: 'hidden', backgroundColor: colors.accent, color: colors.onAccent, borderRadius: radius.sm, paddingHorizontal: space.md, paddingVertical: 4, fontWeight: '800' },
  dealName: { fontFamily: fonts.display, fontSize: 22, lineHeight: 26, color: colors.onBrand },
  dealWhat: { fontSize: 14, color: colors.onBrand, opacity: 0.8 },
  priceRow: { flexDirection: 'row', alignItems: 'baseline', gap: space.md },
  price: { fontFamily: fonts.display, fontSize: 28, color: colors.onBrand },
  worth: { fontSize: 15, color: colors.onBrand, opacity: 0.6, textDecorationLine: 'line-through' },
  rule: { height: 1, backgroundColor: 'rgba(255,255,255,0.25)' },
  where: { fontSize: 13, fontWeight: '700', color: colors.onBrand },

  feature: { height: 220, borderRadius: 28, overflow: 'hidden', justifyContent: 'flex-end' },
  band: { backgroundColor: 'rgba(20, 12, 28, 0.58)', padding: space.lg, gap: 2 },
  featureName: { fontFamily: fonts.display, fontSize: 24, color: '#fff' },
  featureWhere: { fontSize: 14, color: '#fff', opacity: 0.9 },
  grid: { flexDirection: 'row', gap: space.md },
  cell: { flex: 1, gap: 3 },
  cellPhoto: { width: '100%', height: 130, borderRadius: radius.lg, marginBottom: 2 },

  rank: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.sm },
  place: { width: 34, fontFamily: fonts.display, fontSize: 34, color: colors.primary, textAlign: 'center' },
  thumb: { width: 72, height: 72, borderRadius: radius.md },
  rating: { flexDirection: 'row', alignItems: 'center', gap: 6 },
}));
