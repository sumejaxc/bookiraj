import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet } from 'react-native';

import { Chip } from '../../components/ui';
import type { Grouped } from '../../lib/serviceGroups';
import { space, themed } from '../../lib/theme';

export const ALL = 'all';

// Which chip is on when the page opens: the featured ones if there are any, otherwise everything.
type Id = { id: string };

export const firstGroup = (groups: Grouped<unknown>[]) => (groups.some((g) => g.kind === 'featured') ? 'featured' : ALL);

// The group a service sits in, for opening the list on the right chip.
export const groupOf = (groups: Grouped<Id>[], id: string) =>
  (groups.find((g) => g.kind !== 'featured' && g.items.some((x) => x.id === id)) ?? groups.find((g) => g.items.some((x) => x.id === id)))?.key ?? ALL;

// The service groups side by side. Tap one to see only its services.
export function GroupChips({ groups, value, onChange, picked = [] }: { groups: Grouped<Id>[]; value: string; onChange: (key: string) => void; picked?: string[] }) {
  const { t } = useTranslation();
  const total = groups.filter((g) => g.kind !== 'featured').reduce((n, g) => n + g.items.length, 0);
  // A tick and a number show how many are already chosen in a group you are not looking at.
  const label = (g: Grouped<Id>) => {
    const n = g.items.filter((x) => picked.includes(x.id)).length;
    return `${g.kind === 'featured' ? '★ ' + t('serviceGroups.featured') : g.kind === 'rest' ? t('serviceGroups.rest') : g.title} (${g.items.length})${n ? ` ✓${n}` : ''}`;
  };
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={s.scroll} contentContainerStyle={s.row}>
      <Chip label={`${t('serviceGroups.all')} (${total})${picked.length ? ` ✓${picked.length}` : ''}`} on={value === ALL} onPress={() => onChange(ALL)} />
      {groups.map((g) => <Chip key={g.key} label={label(g)} on={value === g.key} onPress={() => onChange(g.key)} />)}
    </ScrollView>
  );
}

const s = themed(() => StyleSheet.create({
  // Without this a sideways scroller inside a column grows to the height of the screen on a phone.
  scroll: { flexGrow: 0, flexShrink: 0, minHeight: 48 },
  row: { gap: space.sm, alignItems: 'center', paddingVertical: space.xs },
}));
