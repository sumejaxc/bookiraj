import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, radius, space, type, themed } from '../../lib/theme';
import type { SlotRow } from './slotGrid';

type Props = {
  rows: SlotRow[];
  staff: { id: string; name: string }[];
  onPick: (staffId: string, startsAt: string) => void;
};

const PARTS = [
  { key: 'morning', from: '00:00' },
  { key: 'afternoon', from: '12:00' },
  { key: 'evening', from: '17:00' },
] as const;

// Free start times by part of the day. With "Anyone", each time goes to the
// first free hairdresser, whose name is on the button.
export function TimeList({ rows, staff, onPick }: Props) {
  const { t } = useTranslation();
  return (
    <View style={{ gap: space.md }}>
      {PARTS.map((part, i) => {
        const inPart = rows.filter((r) => r.time >= part.from && r.time < (PARTS[i + 1]?.from ?? '24:00'));
        if (inPart.length === 0) return null;
        return (
          <View key={part.key} style={{ gap: space.sm }}>
            <Text style={type.strong}>{t(`search.${part.key}`)}</Text>
            <View style={s.times}>
              {inPart.map((r) => {
                const who = staff.find((m) => r.free[m.id]);
                if (!who) return null;
                return (
                  <Pressable
                    key={r.startsAt}
                    accessibilityRole="button"
                    accessibilityLabel={`${r.time} ${who.name}`}
                    onPress={() => onPick(who.id, r.startsAt)}
                    style={({ pressed }) => [s.time, pressed && s.pressed]}
                  >
                    <Text style={s.clock}>{r.time}</Text>
                    {staff.length > 1 ? <Text style={s.who} numberOfLines={1}>{who.name}</Text> : null}
                  </Pressable>
                );
              })}
            </View>
          </View>
        );
      })}
    </View>
  );
}

const s = themed(() => StyleSheet.create({
  times: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  time: { width: '22.6%', minHeight: 48, borderRadius: radius.sm, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center', paddingVertical: space.xs },
  pressed: { backgroundColor: colors.accent },
  clock: { fontSize: 16, fontWeight: '700', color: colors.text },
  who: { fontSize: 11, color: colors.textMuted },
}));
