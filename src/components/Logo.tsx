import { StyleSheet, Text, View } from 'react-native';
import Svg, { Rect } from 'react-native-svg';

import { colors, fonts } from '../lib/theme';

// A "b" built from time slots, around the one that is booked (amber).
const SLOTS = [[0, 0], [0, 1], [0, 2], [0, 3], [0, 4], [0, 5], [1, 2], [2, 2], [3, 3], [3, 4], [1, 5], [2, 5]];

export function LogoMark({ size = 56 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48">
      <Rect width={48} height={48} rx={12} fill={colors.primary} />
      {SLOTS.map(([col, row]) => (
        <Rect key={`${col}-${row}`} x={12.2 + col * 6.2} y={6 + row * 6.2} width={5} height={5} rx={1.5} fill={colors.onPrimary} />
      ))}
      <Rect x={18.4} y={24.6} width={11.2} height={11.2} rx={2.5} fill={colors.accent} />
    </Svg>
  );
}

export function Logo() {
  return (
    <View style={s.row} accessibilityRole="header" accessibilityLabel="bookiraj">
      <LogoMark size={48} />
      <Text style={s.word}>bookiraj</Text>
    </View>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  word: { fontFamily: fonts.display, fontSize: 34, color: colors.text, letterSpacing: -1 },
});
