import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { useTranslation } from 'react-i18next';
import { FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { SalonSummary } from '../../api/salons';
import { CategoryTiles } from '../../components/CategoryTiles';
import type { Category } from '../../lib/categories';
import { colors, radius, space, type, themed } from '../../lib/theme';
import { dateParts, todayLocal } from '../../lib/time';
import { hoursLabel, presetOf, type Search } from './search';
import { FilterChips, SearchSheets, useSearchSheet } from './FilterBar';

type Props = {
  search: Search;
  change: (patch: Partial<Search>) => void;
  cities: string[];
  order: readonly Category[];
  salons: SalonSummary[];
  message: string | null;
  renderSalon: (s: SalonSummary) => React.ReactElement;
  located: boolean;
  onUseLocation: () => void;
  bottomSpace: number;
  // Sits at the right end of the search field (the list/map switch).
  trailing?: React.ReactNode;
};

export function SearchList(p: Props) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { sheet, open, close, opened } = useSearchSheet();
  const { search, change } = p;

  const day = (d: string) => {
    if (d === todayLocal()) return t('search.today');
    const parts = dateParts(d);
    return `${t(`booking.weekdayShort${parts.weekday}`)} ${parts.dayMonth}`;
  };
  const where = search.city ?? (search.sort === 'nearest' && p.located ? t('salons.nearMe') : t('salons.allCities'));
  const preset = presetOf(search.hours);
  const when = search.date
    ? [day(search.date), preset ? t(`search.${preset}`) : search.hours && hoursLabel(search.hours)].filter(Boolean).join(', ')
    : t('search.anyTime');

  const field = (icon: SymbolViewProps['name'], label: string, value: string, onPress: () => void) => (
    <Pressable accessibilityRole="button" accessibilityLabel={`${label}: ${value}`} onPress={onPress} style={s.field}>
      <SymbolView name={icon} size={20} tintColor={colors.primary} />
      <View style={{ flex: 1 }}>
        <Text style={s.fieldLabel}>{label}</Text>
        <Text style={type.strong} numberOfLines={2}>{value}</Text>
      </View>
    </Pressable>
  );

  const header = (
    <View style={s.header}>
      <View style={s.box}>
        <View style={s.field}>
          <SymbolView name={{ ios: 'magnifyingglass', android: 'search', web: 'search' }} size={20} tintColor={colors.primary} />
          <TextInput
            accessibilityLabel={t('salons.search')}
            placeholder={t('salons.search')}
            placeholderTextColor={colors.placeholder}
            value={search.name}
            onChangeText={(name) => change({ name })}
            style={s.input}
          />
          {p.trailing}
        </View>
        <View style={s.split}>
          {field({ ios: 'mappin.and.ellipse', android: 'location_on', web: 'location_on' }, t('search.where'), where, () => open('where'))}
          <View style={s.rule} />
          {field({ ios: 'calendar', android: 'calendar_month', web: 'calendar_month' }, t('search.when'), when, () => open('when'))}
        </View>
      </View>

      <CategoryTiles row order={p.order} selected={search.category ? [search.category] : []} onToggle={(c) => change({ category: search.category === c ? null : c })} />

      <FilterChips search={search} change={change} open={open} />
      <Text style={[type.muted, s.count]}>{t('search.results', { count: p.salons.length })}</Text>
      {p.message ? <Text style={s.message}>{p.message}</Text> : null}
    </View>
  );

  return (
    <>
      <FlatList keyboardDismissMode="on-drag"
        data={p.salons}
        keyExtractor={(x) => x.id}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={header}
        contentContainerStyle={{ paddingTop: insets.top + space.sm, paddingBottom: p.bottomSpace + 72, gap: space.xl }}
        renderItem={({ item }) => <View style={s.row}>{p.renderSalon(item)}</View>}
      />

      <SearchSheets sheet={sheet} close={close} opened={opened} search={search} change={change} cities={p.cities} located={p.located} onUseLocation={p.onUseLocation} />
    </>
  );
}

const s = themed(() => StyleSheet.create({
  header: { gap: space.lg },
  box: { marginHorizontal: space.lg, borderWidth: 1, borderColor: colors.border, borderRadius: radius.lg, backgroundColor: colors.background, boxShadow: '0 4px 16px rgba(33, 26, 41, 0.08)' },
  field: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, minHeight: 58 },
  input: { flex: 1, fontSize: 16, color: colors.text, minHeight: 56 },
  split: { flexDirection: 'row', borderTopWidth: 1, borderTopColor: colors.border },
  rule: { width: 1, backgroundColor: colors.border },
  fieldLabel: { fontSize: 12, color: colors.textMuted },
  bar: { gap: space.sm, paddingHorizontal: space.lg },
  count: { paddingHorizontal: space.lg, marginTop: -space.sm },
  message: { ...type.body, marginHorizontal: space.lg, padding: space.lg, borderRadius: radius.md, backgroundColor: colors.surface },
  row: { paddingHorizontal: space.lg },
  done: { minHeight: 48, borderRadius: radius.pill, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  clear: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  doneText: { color: colors.onPrimary, fontWeight: '700', fontSize: 16 },
}));
