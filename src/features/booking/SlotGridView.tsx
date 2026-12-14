import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { colors, radius, space, type, themed } from '../../lib/theme';
import type { SlotRow } from './slotGrid';

type Props = {
  rows: SlotRow[];
  staff: { id: string; name: string }[];
  onPick: (staffId: string, startsAt: string) => void;
};

// One column per hairdresser (a single column when one is chosen); a free cell
// is pressable and carries "HH:mm Name" as its accessibility label.
export function SlotGrid({ rows, staff, onPick }: Props) {
  const single = staff.length === 1;
  if (single) {
    const only = staff[0];
    return (
      <View style={s.times}>
        {rows.filter((r) => r.free[only.id]).map((r) => (
          <Pressable
            key={r.startsAt}
            accessibilityRole="button"
            accessibilityLabel={`${r.time} ${only.name}`}
            style={[s.cell, s.free]}
            onPress={() => onPick(only.id, r.startsAt)}
          >
            <Text style={s.freeText}>{r.time}</Text>
          </Pressable>
        ))}
      </View>
    );
  }
  return (
    <ScrollView keyboardShouldPersistTaps="handled" horizontal contentContainerStyle={{ flexGrow: 1 }}>
      <View style={s.grid}>
          <View style={s.row}>
            <View style={s.timeCell} />
            {staff.map((m) => (
              <Text key={m.id} style={[s.cell, s.header]} numberOfLines={1}>
                {m.name}
              </Text>
            ))}
          </View>
        {rows.map((r) => (
          <View key={r.startsAt} style={s.row}>
            <Text style={s.timeCell}>{r.time}</Text>
            {staff.map((m) =>
              r.free[m.id] ? (
                <Pressable
                  key={m.id}
                  accessibilityRole="button"
                  accessibilityLabel={`${r.time} ${m.name}`}
                  style={[s.cell, s.free]}
                  onPress={() => onPick(m.id, r.startsAt)}
                >
                  <Text style={s.freeText}>{r.time}</Text>
                </Pressable>
              ) : (
                <View key={m.id} style={[s.cell, s.busy]} />
              ),
            )}
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

const s = themed(() => StyleSheet.create({
  times: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  grid: { gap: space.sm },
  row: { flexDirection: 'row', gap: space.sm, alignItems: 'center' },
  timeCell: { ...type.strong, width: 52 },
  header: { ...type.strong, textAlign: 'center' },
  cell: { width: 84, minHeight: 44, borderRadius: radius.sm, justifyContent: 'center', alignItems: 'center' },
  free: { borderWidth: 1.5, borderColor: colors.primary },
  freeText: { color: colors.primary, fontWeight: '700' },
  busy: { backgroundColor: colors.surface },
}));
