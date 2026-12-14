import { StyleSheet, Text, View } from 'react-native';
import Svg, { Rect } from 'react-native-svg';

import { colors, fonts, themed } from '../lib/theme';

// A "b" built from time slots, around the one that is booked (amber).
// Listed in the order you would write the letter: down the stem, then round the bowl.
// Units are those of the 48 x 48 mark.
const CELLS = [[0, 0], [0, 1], [0, 2], [0, 3], [0, 4], [0, 5], [1, 2], [2, 2], [3, 3], [3, 4], [2, 5], [1, 5]];
export const SLOTS = CELLS.map(([col, row]) => ({ x: 12.2 + col * 6.2, y: 6 + row * 6.2, size: 5, round: 1.5 }));
export const BOOKED = { x: 18.4, y: 24.6, size: 11.2, round: 2.5 };

export function LogoMark({ size = 56 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48">
      <Rect width={48} height={48} rx={12} fill={colors.brand} />
      {SLOTS.map((c) => (
        <Rect key={`${c.x}-${c.y}`} x={c.x} y={c.y} width={c.size} height={c.size} rx={c.round} fill={colors.onBrand} />
      ))}
      <Rect x={BOOKED.x} y={BOOKED.y} width={BOOKED.size} height={BOOKED.size} rx={BOOKED.round} fill={colors.accent} />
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

const s = themed(() => StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  word: { fontFamily: fonts.display, fontSize: 34, color: colors.text, letterSpacing: -1 },
}));
