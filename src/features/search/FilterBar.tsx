import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Option, Sheet } from '../../components/Sheet';
import { Chip } from '../../components/ui';
import { colors, radius, space, type, themed } from '../../lib/theme';
import { dateParts, todayLocal } from '../../lib/time';
import { clearFilters, DISTANCES, filterCount, hoursLabel, PRICES, presetOf, RATINGS, SORTS, type Search } from './search';
import { WhenSheet } from './WhenSheet';

export type SheetName = 'where' | 'when' | 'sort' | 'filters';

// Which sheet is open. The date panel starts fresh each time it opens, from what is applied.
export function useSearchSheet() {
  const [sheet, setSheet] = useState<SheetName | null>(null);
  const [opened, setOpened] = useState(0);
  return {
    sheet,
    opened,
    open: (name: SheetName) => { if (name === 'when') setOpened((n) => n + 1); setSheet(name); },
    close: () => setSheet(null),
  };
}

type ChipsProps = {
  search: Search;
  change: (patch: Partial<Search>) => void;
  open: (name: SheetName) => void;
  // The map has no where/when boxes, so it shows them as chips too.
  withPlace?: { where: string; when: string };
};

// One row that scrolls, so a narrow phone never wraps it. The same on the list and on the map.
export function FilterChips({ search, change, open, withPlace }: ChipsProps) {
  const { t } = useTranslation();
  const filters = filterCount(search);
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={s.scroll} contentContainerStyle={s.bar}>
      {withPlace ? <Chip raised label={`${withPlace.where} ▾`} on={!!search.city} onPress={() => open('where')} /> : null}
      {withPlace ? <Chip raised label={`${withPlace.when} ▾`} on={!!search.date} onPress={() => open('when')} /> : null}
      <Chip raised={!!withPlace} label={t('search.openNow')} on={search.openNow} onPress={() => change({ openNow: !search.openNow })} />
      <Chip raised={!!withPlace} label={`${t(`search.sort.${search.sort}`)} ▾`} on={false} onPress={() => open('sort')} />
      <Chip raised={!!withPlace} label={filters ? `${t('search.filters')} (${filters})` : t('search.filters')} on={filters > 0} onPress={() => open('filters')} />
    </ScrollView>
  );
}

// The words for the where and when chips.
export function usePlaceWords(search: Search, located: boolean) {
  const { t } = useTranslation();
  const day = (d: string) => {
    if (d === todayLocal()) return t('search.today');
    const parts = dateParts(d);
    return `${t(`booking.weekdayShort${parts.weekday}`)} ${parts.dayMonth}`;
  };
  const preset = presetOf(search.hours);
  return {
    where: search.city ?? (search.sort === 'nearest' && located ? t('salons.nearMe') : t('salons.allCities')),
    when: search.date
      ? [day(search.date), preset ? t(`search.${preset}`) : search.hours && hoursLabel(search.hours)].filter(Boolean).join(', ')
      : t('search.anyTime'),
  };
}

type SheetsProps = {
  sheet: SheetName | null;
  close: () => void;
  opened: number;
  search: Search;
  change: (patch: Partial<Search>) => void;
  cities: string[];
  located: boolean;
  onUseLocation: () => void;
};

export function SearchSheets({ sheet, close, opened, search, change, cities, located, onUseLocation }: SheetsProps) {
  const { t } = useTranslation();
  const filters = filterCount(search);
  return (
    <>
      <Sheet visible={sheet === 'where'} title={t('search.where')} onClose={close}>
        <Option label={t('search.myLocation')} on={search.sort === 'nearest' && !search.city} onPress={() => { onUseLocation(); change({ city: undefined, sort: 'nearest' }); close(); }} />
        <Option label={t('salons.allCities')} on={!search.city && search.sort !== 'nearest'} onPress={() => { change({ city: undefined, sort: 'recommended' }); close(); }} />
        {cities.map((c) => (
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
          <Option key={sort} label={t(`search.sort.${sort}`)} on={search.sort === sort} onPress={() => { if (sort === 'nearest') onUseLocation(); change({ sort }); close(); }} />
        ))}
      </Sheet>

      <Sheet
        visible={sheet === 'filters'}
        title={t('search.filters')}
        onClose={close}
        footer={
          <View style={{ gap: space.sm }}>
            <Pressable accessibilityRole="button" style={s.done} onPress={close}>
              <Text style={s.doneText}>{t('search.show')}</Text>
            </Pressable>
            {filters > 0 ? <Pressable accessibilityRole="button" style={s.clear} onPress={() => change(clearFilters())}><Text style={type.strong}>{t('search.clear')}</Text></Pressable> : null}
          </View>
        }
      >
        <Text style={type.strong}>{t('search.rating')}</Text>
        <View style={s.chips}>
          <Chip label={t('search.anyRating')} on={search.minRating === 0} onPress={() => change({ minRating: 0 })} />
          {RATINGS.map((r) => <Chip key={r} label={`★ ${String(r).replace('.', ',')}+`} on={search.minRating === r} onPress={() => change({ minRating: search.minRating === r ? 0 : r })} />)}
        </View>
        <Text style={type.strong}>{t('search.price')}</Text>
        <View style={s.chips}>
          <Chip label={t('search.anyPrice')} on={search.maxPrice === null} onPress={() => change({ maxPrice: null })} />
          {PRICES.map((p) => <Chip key={p} label={t('search.upTo', { price: p })} on={search.maxPrice === p} onPress={() => change({ maxPrice: search.maxPrice === p ? null : p })} />)}
        </View>
        <Text style={type.strong}>{t('search.distance')}</Text>
        <View style={s.chips}>
          <Chip label={t('search.anyDistance')} on={search.maxKm === null} onPress={() => change({ maxKm: null })} />
          {DISTANCES.map((d) => (
            <Chip key={d} label={t('salons.km', { km: d })} on={search.maxKm === d} onPress={() => { if (!located) onUseLocation(); change({ maxKm: search.maxKm === d ? null : d }); }} />
          ))}
        </View>
        <Option label={t('search.offersOnly')} on={search.offersOnly} onPress={() => change({ offersOnly: !search.offersOnly })} />
        <Option label={t('search.weekendOnly')} on={search.weekendOnly} onPress={() => change({ weekendOnly: !search.weekendOnly })} />
        <Option label={t('search.mineOnly')} on={search.mineOnly} onPress={() => change({ mineOnly: !search.mineOnly })} />
      </Sheet>
    </>
  );
}

const s = themed(() => StyleSheet.create({
  scroll: { flexGrow: 0, flexShrink: 0 },
  bar: { gap: space.sm, paddingHorizontal: space.lg, paddingVertical: space.xs },
  done: { minHeight: 48, borderRadius: radius.pill, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  doneText: { color: colors.onPrimary, fontWeight: '700', fontSize: 16 },
  clear: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
}));
