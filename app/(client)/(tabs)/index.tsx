import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, Keyboard, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { freeSalons, listCities, listSalons, type SalonSummary } from '../../../src/api/salons';
import { SalonMap, type MapSalon } from '../../../src/components/SalonMap';
import { Stars } from '../../../src/components/Stars';
import { ViewToggle } from '../../../src/components/ViewToggle';
import { Button, Photo } from '../../../src/components/ui';
import { useOnboarding } from '../../../src/features/auth/useProfilePhone';
import { useSession } from '../../../src/features/auth/useSession';
import { SaveButton } from '../../../src/features/favourites/SaveButton';
import { distanceKm, useLocation } from '../../../src/features/location/useLocation';
import { EMPTY_SEARCH, hourTimes, matchesText, passesFilters, type Search, isOpen } from '../../../src/features/search/search';
import { SearchList } from '../../../src/features/search/SearchList';
import { FilterChips, SearchSheets, usePlaceWords, useSearchSheet } from '../../../src/features/search/FilterBar';
import { CATEGORIES, type Category } from '../../../src/lib/categories';
import { formatKm } from '../../../src/lib/format';
import { useTabSpace } from '../../../src/lib/tabSpace';
import { colors, radius, space, type, themed } from '../../../src/lib/theme';

export default function Salons() {
  const { t } = useTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const tabSpace = useTabSpace();
  const [search, setSearch] = useState<Search>(EMPTY_SEARCH);
  const change = (patch: Partial<Search>) => setSearch((cur) => ({ ...cur, ...patch }));
  const [list, setList] = useState(false);
  // Sent from Otkrij: show the list, for one kind of salon.
  const { category, at } = useLocalSearchParams<{ category?: string; at?: string }>();
  useEffect(() => {
    if (!category || !(CATEGORIES as readonly string[]).includes(category)) return;
    setSearch((cur) => ({ ...cur, category: category as Category }));
    setList(true);
  }, [category, at]);
  const [selected, setSelected] = useState<string | null>(null);
  const [recenter, setRecenter] = useState(0);
  // Results under the map's search bar: open while a name is being searched.
  const [searching, setSearching] = useState(false);
  const [focus, setFocus] = useState(0);
  const { session } = useSession();
  const interests = useOnboarding(session?.user.id ?? null).interests ?? [];
  const location = useLocation();
  // The same filters as the list: one search, two ways to look at it.
  const sheets = useSearchSheet();
  const words = usePlaceWords(search, !!location.point);

  const cities = useQuery({ queryKey: ['cities'], queryFn: listCities });
  const salons = useQuery({ queryKey: ['salons', search.city ?? null], queryFn: () => listSalons(search.city) });
  const free = useQuery({
    queryKey: ['free-salons', search.date, search.hours],
    queryFn: () => freeSalons(search.date!, ...hourTimes(search.hours)),
    enabled: !!search.date,
  });

  const km = (x: SalonSummary) =>
    location.point && x.latitude != null && x.longitude != null
      ? distanceKm(location.point, { latitude: x.latitude, longitude: x.longitude })
      : null;
  const liked = (x: SalonSummary) => Number((x.categories ?? []).some((c) => interests.includes(c)));
  const compare: Record<Search['sort'], (a: SalonSummary, b: SalonSummary) => number> = {
    recommended: (a, b) => liked(b) - liked(a) || (b.rating ?? 0) - (a.rating ?? 0),
    nearest: (a, b) => (km(a) ?? Infinity) - (km(b) ?? Infinity),
    rating: (a, b) => (b.rating ?? 0) - (a.rating ?? 0),
    price: (a, b) => (a.fromPrice ?? Infinity) - (b.fromPrice ?? Infinity),
  };

  const needle = search.name.trim().toLocaleLowerCase();
  const shown = (salons.data ?? [])
    .filter(
      (x) =>
        matchesText(x, needle) &&
        (!search.category || (x.categories ?? []).includes(search.category)) &&
        (!search.date || (free.data ?? []).includes(x.id)) &&
        (!search.openNow || isOpen(x.hours)) &&
        passesFilters(x, search, km(x), !!liked(x)),
    )
    .sort(compare[search.sort]);
  const onMap = shown.filter((x): x is SalonSummary & MapSalon => x.latitude != null && x.longitude != null);
  // The picked pin's card goes first, so it is visible without scrolling.
  const tiles = [...shown].sort((a, b) => Number(b.id === selected) - Number(a.id === selected));
  const order = [...CATEGORIES].sort((a, b) => Number(interests.includes(b)) - Number(interests.includes(a)));

  const suggest = !list && searching && needle.length > 0;
  const popup = list ? undefined : onMap.find((x) => x.id === selected);
  const open = (id: string) => router.push({ pathname: '/salon/[id]', params: { id } });
  const locate = async () => {
    if (!location.point) await location.ask();
    setRecenter((n) => n + 1);
  };

  function pick(x: SalonSummary, clearName = true) {
    Keyboard.dismiss();
    setSearching(false);
    if (clearName) change({ name: '' });
    setSelected(x.id);
    setFocus((n) => n + 1);
  }

  const rating = (x: SalonSummary) =>
    x.rating ? (
      <View style={s.ratingRow}>
        <Stars value={x.rating} size={14} />
        <Text style={type.muted}>{`${x.rating.toFixed(1)} (${x.reviewCount})`}</Text>
      </View>
    ) : null;
  const where = (x: SalonSummary) =>
    [km(x) === null ? null : t('salons.km', { km: km(x)!.toFixed(1) }), x.address, x.city].filter(Boolean).join(', ');

  const card = (sal: SalonSummary) => (
    <View>
      <Pressable
        accessibilityRole="button"
        // On the map a card does what its pin does: show the salon's card first. The list opens the salon.
        onPress={() => (list ? open(sal.id) : pick(sal, false))}
        style={list ? s.item : [s.tile, sal.id === selected && s.tileOn]}
      >
        <Photo uri={sal.coverPhotoUrl} name={sal.name} style={list ? s.cover : s.thumb} />
        <View style={s.info}>
          <Text style={type.heading} numberOfLines={1}>{sal.name}</Text>
          {rating(sal)}
          <Text style={type.muted} numberOfLines={2}>{where(sal)}</Text>
          {list && sal.fromPrice != null ? <Text style={type.strong}>{t('search.from', { price: formatKm(sal.fromPrice) })}</Text> : null}
        </View>
      </Pressable>
      {list ? <SaveButton salonId={sal.id} name={sal.name} style={s.heart} /> : null}
    </View>
  );

  const empty = salons.isError || free.isError
    ? t('setup.loadFailed')
    : salons.data && (!search.date || free.data) && shown.length === 0 ? t(search.date ? 'search.noTime' : 'salons.empty') : null;

  if (list) {
    return (
      <View style={s.screen}>
        <SearchList
          search={search}
          change={change}
          cities={cities.data ?? []}
          order={order}
          salons={shown}
          message={empty}
          renderSalon={card}
          located={!!location.point}
          onUseLocation={() => { if (!location.point) location.ask(); }}
          bottomSpace={tabSpace}
          trailing={<ViewToggle list onChange={setList} />}
        />
      </View>
    );
  }

  return (
    <View style={s.screen}>
      <SalonMap
        salons={onMap}
        selectedId={selected}
        onSelect={(id) => { setSearching(false); setSelected(id); }}
        me={location.point}
        recenter={recenter}
        focus={focus}
      />

      <View style={[s.top, { paddingTop: insets.top + space.sm }]} pointerEvents="box-none">
        <View style={s.searchRow}>
          <SymbolView name={{ ios: 'magnifyingglass', android: 'search', web: 'search' }} size={20} tintColor={colors.primary} />
          <TextInput
            accessibilityLabel={t('salons.search')}
            placeholder={t('salons.search')}
            placeholderTextColor={colors.placeholder}
            value={search.name}
            onChangeText={(name) => { change({ name }); setSearching(true); setSelected(null); }}
            onFocus={() => setSearching(true)}
            returnKeyType="search"
            style={s.search}
          />
          <ViewToggle list={false} onChange={setList} />
        </View>
        {suggest ? (
          <View style={s.results}>
            <ScrollView keyboardShouldPersistTaps="handled" style={{ maxHeight: 290 }}>
              {shown.length === 0 ? <Text style={s.noResult}>{empty ?? t('salons.empty')}</Text> : null}
              {shown.map((x) => (
                <Pressable key={x.id} accessibilityRole="button" style={({ pressed }) => [s.result, pressed && { backgroundColor: colors.surface }]} onPress={() => pick(x)}>
                  <Photo uri={x.coverPhotoUrl} name={x.name} style={s.resultPhoto} />
                  <View style={s.info}>
                    <Text style={type.strong} numberOfLines={1}>{x.name}</Text>
                    <Text style={type.muted} numberOfLines={1}>{where(x)}</Text>
                  </View>
                </Pressable>
              ))}
            </ScrollView>
          </View>
        ) : (
          <>
            <FilterChips search={search} change={change} open={sheets.open} withPlace={words} />
            {empty ? <Text style={s.message}>{empty}</Text> : null}
          </>
        )}
      </View>
      <SearchSheets
        sheet={sheets.sheet}
        close={sheets.close}
        opened={sheets.opened}
        search={search}
        change={change}
        cities={cities.data ?? []}
        located={!!location.point}
        onUseLocation={() => { if (!location.point) location.ask(); }}
      />

      {popup ? (
        <View style={[s.popup, { bottom: space.lg + tabSpace }]}>
          <Photo uri={popup.coverPhotoUrl} name={popup.name} style={s.popupCover} />
          <SaveButton salonId={popup.id} name={popup.name} style={s.popupHeart} />
          <Pressable accessibilityRole="button" accessibilityLabel={t('salons.close')} style={s.close} hitSlop={8} onPress={() => setSelected(null)}>
            <Text style={s.closeText}>✕</Text>
          </Pressable>
          <View style={s.popupBody}>
            <Text style={type.heading}>{popup.name}</Text>
            {rating(popup)}
            <Text style={type.muted}>{where(popup)}</Text>
            <Button label={t('salons.view')} onPress={() => open(popup.id)} style={{ marginTop: space.sm }} />
          </View>
        </View>
      ) : (
        <View style={[s.bottom, { bottom: tabSpace }]} pointerEvents="box-none">
          <Pressable accessibilityRole="button" accessibilityLabel={t('search.myLocation')} style={s.locate} onPress={locate}>
            <SymbolView
              name={{ ios: location.point ? 'location.fill' : 'location', android: 'my_location', web: 'my_location' }}
              size={24}
              tintColor={colors.primary}
            />
          </Pressable>
          <FlatList keyboardShouldPersistTaps="handled"
            horizontal
            data={tiles}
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

const s = themed(() => StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  top: { gap: space.sm },
  searchRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm, marginHorizontal: space.md, paddingLeft: space.lg, paddingRight: space.sm, minHeight: 56, borderRadius: radius.pill, backgroundColor: colors.background, ...shadow },
  search: { flex: 1, minHeight: 50, fontSize: 16, color: colors.text },
  message: { ...type.body, marginHorizontal: space.lg, padding: space.lg, borderRadius: radius.md, backgroundColor: colors.surface },
  results: { marginHorizontal: space.lg, backgroundColor: colors.background, borderRadius: radius.lg, overflow: 'hidden', ...shadow },
  result: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, minHeight: 58 },
  resultPhoto: { width: 46, height: 46, borderRadius: radius.md },
  noResult: { ...type.body, padding: space.lg },
  item: { gap: space.sm },
  cover: { height: 190, borderRadius: radius.lg },
  heart: { position: 'absolute', top: space.md, right: space.md },
  popupHeart: { position: 'absolute', top: space.sm, left: space.sm },
  info: { flex: 1, gap: 2 },
  ratingRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  bottom: { position: 'absolute', left: 0, right: 0 },
  locate: { alignSelf: 'flex-end', marginRight: space.lg, width: 52, height: 52, borderRadius: 26, backgroundColor: colors.background, alignItems: 'center', justifyContent: 'center', ...shadow },
  tiles: { gap: space.md, padding: space.lg },
  tile: { width: 290, flexDirection: 'row', alignItems: 'center', gap: space.md, backgroundColor: colors.background, borderRadius: radius.lg, padding: space.md, borderWidth: 2, borderColor: colors.background, ...shadow },
  tileOn: { borderColor: colors.accent },
  thumb: { width: 72, height: 72, borderRadius: radius.md },
  popup: { position: 'absolute', left: space.lg, right: space.lg, backgroundColor: colors.background, borderRadius: radius.lg, overflow: 'hidden', ...shadow },
  popupCover: { height: 150 },
  popupBody: { padding: space.lg, gap: space.xs },
  close: { position: 'absolute', top: space.sm, right: space.sm, width: 34, height: 34, borderRadius: 17, backgroundColor: colors.background, alignItems: 'center', justifyContent: 'center' },
  closeText: { fontSize: 16, color: colors.text, fontWeight: '700' },
}));
