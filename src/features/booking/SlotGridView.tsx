import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { colors } from '../../lib/theme';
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
  return (
    <ScrollView horizontal={!single} contentContainerStyle={{ flexGrow: 1 }}>
      <View style={s.grid}>
        {!single ? (
          <View style={s.row}>
            <View style={s.timeCell} />
            {staff.map((m) => (
              <Text key={m.id} style={[s.cell, s.header]} numberOfLines={1}>
                {m.name}
              </Text>
            ))}
          </View>
        ) : null}
        {rows.map((r) => (
          <View key={r.startsAt} style={s.row}>
            {!single ? <Text style={s.timeCell}>{r.time}</Text> : null}
            {staff.map((m) =>
              r.free[m.id] ? (
                <Pressable
                  key={m.id}
                  accessibilityRole="button"
                  accessibilityLabel={`${r.time} ${m.name}`}
                  style={[s.cell, s.free, single && s.singleCell]}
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

const s = StyleSheet.create({
  grid: { gap: 6 },
  row: { flexDirection: 'row', gap: 6, alignItems: 'center' },
  timeCell: { width: 52, color: colors.text, fontWeight: '600' },
  header: { color: colors.text, fontWeight: '600', textAlign: 'center' },
  cell: { width: 84, minHeight: 36, borderRadius: 6, justifyContent: 'center', alignItems: 'center' },
  singleCell: { flex: 1, width: undefined },
  free: { backgroundColor: colors.primary },
  freeText: { color: '#fff', fontWeight: '600' },
  busy: { backgroundColor: '#eee' },
});
