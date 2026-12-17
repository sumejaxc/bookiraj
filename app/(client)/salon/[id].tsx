import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { SymbolView } from 'expo-symbols';
import { useTranslation } from 'react-i18next';
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { rememberSalon } from '../../../src/lib/recent';
import { ScreenHeader } from '../../../src/components/ScreenHeader';
import { SaveButton } from '../../../src/features/favourites/SaveButton';
import { getSalon } from '../../../src/api/salons';
import { Stars } from '../../../src/components/Stars';
import { Photo } from '../../../src/components/ui';
import { PackageCard, ServiceCard } from '../../../src/features/salon/offers';
import { groupServices, needsHeadings } from '../../../src/lib/serviceGroups';
import { listPromotions } from '../../../src/api/promotions';
import { ALL, firstGroup, GroupChips } from '../../../src/features/salon/GroupChips';
import { PromotionCard } from '../../../src/features/salon/PromotionCard';
import { localDateLabel, todayLocal } from '../../../src/lib/time';
import { colors, radius, space, type, themed } from '../../../src/lib/theme';

export default function SalonPage() {
  const { t } = useTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  // The service group on show; until one is tapped, the featured ones.
  const [group, setGroup] = useState<string | null>(null);
  const [tab, setTab] = useState<'services' | 'packages' | 'offers'>('services');
  const queryClient = useQueryClient();
  const q = useQuery({ queryKey: ['salon', id], queryFn: () => getSalon(id), enabled: !!id });
  const promoQ = useQuery({ queryKey: ['promotions', id], queryFn: () => listPromotions(id), enabled: !!id });
  const promotions = promoQ.data ?? [];

  const opened = !!q.data;
  useEffect(() => {
    if (opened) rememberSalon(id).then(() => queryClient.invalidateQueries({ queryKey: ['recent'] }));
  }, [opened, id, queryClient]);

  const header = <ScreenHeader title={t('tabs.salons')} onBack={() => (router.canGoBack() ? router.back() : router.replace('/'))} />;
  if (q.isError) return <View style={s.scroll}>{header}<Text style={s.screen}>{t('setup.loadFailed')}</Text></View>;
  if (!q.data) return <View style={s.scroll}>{header}</View>;
  const salon = q.data;
  // A package is offered only while all its services are.
  const packages = (salon.packages ?? []).flatMap((pack) => {
    const items = pack.serviceIds.flatMap((x) => salon.services.filter((sv) => sv.id === x));
    return items.length === pack.serviceIds.length && items.length > 0 ? [{ pack, items }] : [];
  });

  const card = (sv: (typeof salon.services)[number], featured: boolean) => (
    <ServiceCard
      key={sv.id}
      service={sv}
      featured={featured}
      onBook={() => router.push({ pathname: '/book/[salonId]', params: { salonId: salon.id, serviceId: sv.id, at: String(Date.now()) } })}
    />
  );

  return (
    <View style={s.scroll}>
    {header}
    <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" contentContainerStyle={[s.page, { paddingBottom: space.xxl + insets.bottom }]}>
      <View>
        <Photo uri={salon.coverPhotoUrl} name={salon.name} style={s.hero} />
        <SaveButton salonId={salon.id} name={salon.name} style={s.save} />
      </View>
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
          <ScrollView keyboardShouldPersistTaps="handled" horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm }}>
            {salon.photos.slice(1).map((uri) => (
              <Photo key={uri} uri={uri} name={salon.name} style={s.thumb} />
            ))}
          </ScrollView>
        ) : null}

        <View style={s.tabs}>
          {(['services', 'packages', ...(promotions.length ? (['offers'] as const) : [])] as const).map((k) => (
            <Pressable key={k} accessibilityRole="tab" accessibilityState={{ selected: tab === k }} onPress={() => setTab(k)} style={[s.tab, tab === k && s.tabOn]}>
              <Text style={[type.strong, tab !== k && { color: colors.textMuted }]}>
                {`${t(`salons.${k}`)} (${k === 'services' ? salon.services.length : k === 'packages' ? packages.length : promotions.length})`}
              </Text>
            </Pressable>
          ))}
        </View>

        <View style={{ gap: space.md, marginTop: space.sm }}>
          {tab === 'services' && salon.services.some((x) => x.varies) ? (
            <View style={s.notice}>
              <SymbolView name={{ ios: 'person.2.fill', android: 'group', web: 'group' }} size={22} tintColor={colors.primary} />
              <Text style={[type.body, { flex: 1 }]}>{t('priceMode.differ')}</Text>
            </View>
          ) : null}
          {tab === 'offers' ? (
            promotions.map((p) => (
              <PromotionCard
                key={p.id}
                promo={p}
                today={todayLocal()}
                serviceNames={p.serviceIds.flatMap((sid) => salon.services.filter((x) => x.id === sid).map((x) => x.name))}
                onBook={() => router.push({ pathname: '/book/[salonId]', params: { salonId: salon.id, ...(p.serviceIds.length ? { serviceIds: p.serviceIds.join(',') } : {}), at: String(Date.now()) } })}
              />
            ))
          ) : tab === 'packages' ? (
            <>
              {packages.length === 0 ? <Text style={type.muted}>{t('packages.none')}</Text> : null}
              {packages.map(({ pack, items }) => (
                <PackageCard
                  key={pack.id}
                  pack={pack}
                  items={items}
                  onBook={() =>
                    router.push({ pathname: '/book/[salonId]', params: { salonId: salon.id, packageId: pack.id, serviceIds: pack.serviceIds.join(','), at: String(Date.now()) } })
                  }
                />
              ))}
            </>
          ) : (
            (() => {
              const groups = groupServices(salon.services);
              if (!needsHeadings(groups)) return groups.flatMap((g) => g.items).map((sv) => card(sv, false));
              const key = group ?? firstGroup(groups);
              const shown = key === ALL ? groups.filter((g) => g.kind !== 'featured') : groups.filter((g) => g.key === key);
              return (
                <>
                  <GroupChips groups={groups} value={key} onChange={setGroup} />
                  {shown.map((g) => (
                    <View key={g.key} style={{ gap: space.md }}>
                      {key === ALL ? <Text style={s.group}>{g.kind === 'rest' ? t('serviceGroups.rest') : g.title}</Text> : null}
                      {g.items.map((sv) => card(sv, g.kind === 'featured'))}
                    </View>
                  ))}
                </>
              );
            })()
          )}
        </View>

        <Text style={s.heading}>{t('salons.staff')}</Text>
        <ScrollView keyboardShouldPersistTaps="handled" horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.lg }}>
          {salon.staff.map((m) => (
            <Pressable
              key={m.id}
              accessibilityRole="button"
              accessibilityLabel={m.name}
              style={s.member}
              onPress={() => router.push({ pathname: '/staff/[id]', params: { id: m.id, salonId: salon.id } })}
            >
              <Photo uri={m.photoUrl} name={m.name} style={s.avatar} />
              <Text style={type.muted} numberOfLines={1}>{m.name}</Text>
              {m.rating ? <Text style={type.strong}>{`★ ${m.rating.toFixed(1)}`}</Text> : null}
            </Pressable>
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
            <Text style={type.muted}>{localDateLabel(r.createdAt)}</Text>
          </View>
        ))}
      </View>
    </ScrollView>
    </View>
  );
}

const s = themed(() => StyleSheet.create({
  screen: { flex: 1, padding: space.lg, backgroundColor: colors.background },
  scroll: { flex: 1, backgroundColor: colors.background },
  page: { paddingBottom: space.xxl },
  save: { position: 'absolute', right: space.lg, bottom: space.lg },
  hero: { height: 230 },
  body: { padding: space.lg, gap: space.sm },
  phone: { ...type.strong, color: colors.primary, paddingVertical: space.xs },
  thumb: { width: 120, height: 90, borderRadius: radius.md },
  heading: { ...type.heading, marginTop: space.xl },
  notice: { flexDirection: 'row', alignItems: 'center', gap: space.md, backgroundColor: colors.tint, borderRadius: radius.md, padding: space.lg },
  group: { fontSize: 18, fontWeight: '800', color: colors.text, marginTop: space.sm },
  groupFeatured: { fontSize: 18, fontWeight: '800', color: colors.primary, marginTop: space.sm },
  tabs: { flexDirection: 'row', marginTop: space.xl, backgroundColor: colors.surface, borderRadius: radius.pill, padding: 4 },
  tab: { flex: 1, minHeight: 42, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  tabOn: { backgroundColor: colors.background, boxShadow: '0 2px 8px rgba(33, 26, 41, 0.12)' },
  member: { alignItems: 'center', gap: space.xs, width: 72 },
  rating: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  review: { backgroundColor: colors.surface, borderRadius: radius.md, padding: space.lg, gap: space.xs },
  avatar: { width: 64, height: 64, borderRadius: 32 },
}));
