import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, themed } from '../lib/theme';

export function Stars({ value, size = 16, onChange }: { value: number; size?: number; onChange?: (v: number) => void }) {
  return (
    <View style={s.row} accessibilityLabel={onChange ? undefined : `${value.toFixed(1)} / 5`}>
      {[1, 2, 3, 4, 5].map((n) => {
        const star = <Text style={{ fontSize: size, color: n <= Math.round(value) ? colors.accent : colors.border }}>★</Text>;
        return onChange ? (
          <Pressable key={n} accessibilityRole="button" accessibilityLabel={`${n} / 5`} hitSlop={6} onPress={() => onChange(n)}>{star}</Pressable>
        ) : (
          <View key={n}>{star}</View>
        );
      })}
    </View>
  );
}

const s = themed(() => StyleSheet.create({ row: { flexDirection: 'row', gap: 2 } }));
