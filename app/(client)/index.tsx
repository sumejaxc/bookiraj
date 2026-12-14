import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { listCities, listSalons, type SalonSummary } from '../../src/api/salons';
import { SalonMap, type MapSalon } from '../../src/components/SalonMap';
import { useTabSpace } from '../../src/lib/tabSpace';
import { Stars } from '../../src/components/Stars';
import { Button, Chip, Photo } from '../../src/components/ui';
import { colors, radius, space, type } from '../../src/lib/theme';

export default function Salons() {
  const { t } = useTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const tabSpace = useTabSpace();
  const [city, setCity] = useState<string | undefined>();
  const [search, setSearch] = useState('');
  const [list, setList] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const cities = useQuery({ queryKey: ['cities'], queryFn: listCities });
  const salons = useQuery({ queryKey: ['salons', city ?? null], queryFn: () => listSalons(city) });

  const needle = search.trim().toLocaleLowerCase();
  const shown = (salons.data ?? []).filter((x) => x.name.toLocaleLowerCase().includes(needle));
  const onMap = shown.filter((x): x is SalonSummary & MapSalon => x.latitude != null && x.longitude != null);
  // The picked pin's card goes first, so it is visible without scrolling.
  const ordered = list ? shown : [...shown].sort((a, b) => Number(b.id === selected) - Number(a.id === selected));

  const popup = list ? undefined : onMap.find((x) => x.id === selected);
  const rating = (x: SalonSummary) =>
    x.rating ? (
      <View style={s.ratingRow}>
        <Stars value={x.rating} size={14} />
        <Text style={type.muted}>{`${x.rating.toFixed(1)} (${x.reviewCount})`}</Text>
      </View>
    ) : null;

  const open = (id: string) => router.push({ pathname: '/salon/[id]', params: { id } });

  const card = (sal: SalonSummary) => (
    <Pressable
      accessibilityRole="button"
      onPress={() => open(sal.id)}
      style={list ? s.item : [s.tile, sal.id === selected && s.tileOn]}
    >
      <Photo uri={sal.coverPhotoUrl} name={sal.name} style={list ? s.cover : s.thumb} />
      <View style={s.info}>
        <Text style={type.heading} numberOfLines={1}>{sal.name}</Text>
        {rating(sal)}
        <Text style={type.muted} numberOfLines={2}>{[sal.address, sal.city].filter(Boolean).join(', ')}</Text>
      </View>
    </Pressable>
  );

  const empty = salons.isError ? t('setup.loadFailed') : salons.data && shown.length === 0 ? t('salons.empty') : null;

  return (
    <View style={s.screen}>
      {list ? null : <SalonMap salons={onMap} selectedId={selected} onSelect={setSelected} />}

      <View style={[s.top, { paddingTop: insets.top + space.sm }, list && s.solid]} pointerEvents="box-none">
        <View style={s.searchRow}>
          <TextInput
            accessibilityLabel={t('salons.search')}
            placeholder={t('salons.search')}
            placeholderTextColor={colors.placeholder}
            value={search}
            onChangeText={setSearch}
            style={s.search}
          />
          <Pressable accessibilityRole="button" style={s.toggle} onPress={() => setList(!list)}>
            <Text style={s.toggleText}>{list ? t('salons.map') : t('salons.list')}</Text>
          </Pressable>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.chips}>
          <Chip raised={!list} label={t('salons.allCities')} on={!city} onPress={() => setCity(undefined)} />
          {(cities.data ?? []).map((c) => (
            <Chip key={c} raised={!list} label={c} on={city === c} onPress={() => setCity(c)} />
          ))}
        </ScrollView>
        {empty ? <Text style={s.message}>{empty}</Text> : null}
      </View>

      {list ? (
        <FlatList key="list" data={ordered} keyExtractor={(x) => x.id} contentContainerStyle={[s.list, { paddingBottom: space.lg + tabSpace }]} renderItem={({ item }) => card(item)} />
      ) : popup ? (
        <View style={[s.popup, { bottom: space.lg + tabSpace }]}>
          <Photo uri={popup.coverPhotoUrl} name={popup.name} style={s.popupCover} />
          <Pressable accessibilityRole="button" accessibilityLabel={t('salons.close')} style={s.close} hitSlop={8} onPress={() => setSelected(null)}>
            <Text style={s.closeText}>✕</Text>
          </Pressable>
          <View style={s.popupBody}>
            <Text style={type.heading}>{popup.name}</Text>
            {rating(popup)}
            <Text style={type.muted}>{[popup.address, popup.city].filter(Boolean).join(', ')}</Text>
            <Button label={t('salons.view')} onPress={() => open(popup.id)} style={{ marginTop: space.sm }} />
          </View>
        </View>
      ) : (
        <View style={[s.bottom, { bottom: tabSpace }]}>
          <FlatList
            key="map"
            horizontal
            data={ordered}
            keyExtractor={(x) => x.id}
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={s.tiles}
            renderItem={({ item }) => card(item)}
          />
        </View>
      )}
    </View>
  );
}

const shadow = { boxShadow: '0 4px 14px rgba(33, 26, 41, 0.14)' } as const;

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  top: { gap: space.sm, paddingBottom: space.sm },
  solid: { backgroundColor: colors.background },
  searchRow: { flexDirection: 'row', gap: space.sm, paddingHorizontal: space.lg },
  search: { flex: 1, backgroundColor: colors.background, borderWidth: 1, borderColor: colors.border, borderRadius: radius.pill, paddingHorizontal: space.xl, minHeight: 50, fontSize: 16, color: colors.text, ...shadow },
  toggle: { minHeight: 50, borderRadius: radius.pill, backgroundColor: colors.primary, justifyContent: 'center', paddingHorizontal: space.lg },
  toggleText: { color: colors.onPrimary, fontWeight: '700' },
  chips: { gap: space.sm, paddingHorizontal: space.lg, paddingVertical: 2 },
  message: { ...type.body, marginHorizontal: space.lg, padding: space.lg, borderRadius: radius.md, backgroundColor: colors.surface },
  list: { padding: space.lg, gap: space.xl },
  item: { gap: space.sm },
  cover: { height: 180, borderRadius: radius.lg },
  info: { flex: 1, gap: 2 },
  bottom: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  tiles: { gap: space.md, padding: space.lg },
  tile: { width: 290, flexDirection: 'row', alignItems: 'center', gap: space.md, backgroundColor: colors.background, borderRadius: radius.lg, padding: space.md, borderWidth: 2, borderColor: colors.background, ...shadow },
  tileOn: { borderColor: colors.accent },
  ratingRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  popup: { position: 'absolute', left: space.lg, right: space.lg, bottom: space.lg, backgroundColor: colors.background, borderRadius: radius.lg, overflow: 'hidden', ...shadow },
  popupCover: { height: 150 },
  popupBody: { padding: space.lg, gap: space.xs },
  close: { position: 'absolute', top: space.sm, right: space.sm, width: 34, height: 34, borderRadius: 17, backgroundColor: colors.background, alignItems: 'center', justifyContent: 'center' },
  closeText: { fontSize: 16, color: colors.text, fontWeight: '700' },
  thumb: { width: 72, height: 72, borderRadius: radius.md },
});
