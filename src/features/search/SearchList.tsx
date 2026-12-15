import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { SalonSummary } from '../../api/salons';
import { CategoryTiles } from '../../components/CategoryTiles';
import { Option, Sheet } from '../../components/Sheet';
import { Chip } from '../../components/ui';
import type { Category } from '../../lib/categories';
import { colors, radius, space, type, themed } from '../../lib/theme';
import { dateParts, todayLocal } from '../../lib/time';
import { hoursLabel, presetOf, SORTS, type Search } from './search';
import { WhenSheet } from './WhenSheet';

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
};

export function SearchList(p: Props) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const [sheet, setSheet] = useState<'where' | 'when' | 'sort' | 'filters' | null>(null);
  // A fresh date panel each time, starting from what is currently applied.
  const [opened, setOpened] = useState(0);
  const { search, change } = p;
  const close = () => setSheet(null);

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
  const filters = Number(search.topOnly) + Number(search.mineOnly);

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
        </View>
        <View style={s.split}>
          {field({ ios: 'mappin.and.ellipse', android: 'location_on', web: 'location_on' }, t('search.where'), where, () => setSheet('where'))}
          <View style={s.rule} />
          {field({ ios: 'calendar', android: 'calendar_month', web: 'calendar_month' }, t('search.when'), when, () => { setOpened((n) => n + 1); setSheet('when'); })}
        </View>
      </View>

      <CategoryTiles row order={p.order} selected={search.category ? [search.category] : []} onToggle={(c) => change({ category: search.category === c ? null : c })} />

      {/* One row that scrolls, so a narrow phone never wraps it. */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={s.bar}>
        <Chip label={t('search.openNow')} on={search.openNow} onPress={() => change({ openNow: !search.openNow })} />
        <Chip label={`${t(`search.sort.${search.sort}`)} ▾`} on={false} onPress={() => setSheet('sort')} />
        <Chip label={filters ? `${t('search.filters')} (${filters})` : t('search.filters')} on={filters > 0} onPress={() => setSheet('filters')} />
      </ScrollView>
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

      <Sheet visible={sheet === 'where'} title={t('search.where')} onClose={close}>
        <Option label={t('search.myLocation')} on={search.sort === 'nearest' && !search.city} onPress={() => { p.onUseLocation(); change({ city: undefined, sort: 'nearest' }); close(); }} />
        <Option label={t('salons.allCities')} on={!search.city && search.sort !== 'nearest'} onPress={() => { change({ city: undefined, sort: 'recommended' }); close(); }} />
        {p.cities.map((c) => (
          <Option key={c} label={c} on={search.city === c} onPress={() => { change({ city: c }); close(); }} />
        ))}
      </Sheet>

      <WhenSheet
        key={opened}
        visible={sheet === 'when'}
        date={search.date}
        hours={search.hours}
        onClose={close}
        onApply={(date, hours) => { change({ date, hours }); close(); }}
      />

      <Sheet visible={sheet === 'sort'} title={t('search.sortBy')} onClose={close}>
        {SORTS.map((sort) => (
          <Option key={sort} label={t(`search.sort.${sort}`)} on={search.sort === sort} onPress={() => { if (sort === 'nearest') p.onUseLocation(); change({ sort }); close(); }} />
        ))}
      </Sheet>

      <Sheet visible={sheet === 'filters'} title={t('search.filters')} onClose={close}>
        <Option label={t('search.topOnly')} on={search.topOnly} onPress={() => change({ topOnly: !search.topOnly })} />
        <Option label={t('search.mineOnly')} on={search.mineOnly} onPress={() => change({ mineOnly: !search.mineOnly })} />
        <Pressable accessibilityRole="button" style={s.done} onPress={close}>
          <Text style={s.doneText}>{t('search.show')}</Text>
        </Pressable>
      </Sheet>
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
  doneText: { color: colors.onPrimary, fontWeight: '700', fontSize: 16 },
}));
