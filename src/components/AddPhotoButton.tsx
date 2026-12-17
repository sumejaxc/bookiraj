import { Pressable, StyleSheet, Text } from 'react-native';

import { colors, radius, space, themed, type } from '../lib/theme';

// The "add a photo" button under a gallery: the full width of its panel, the text on one line.
export function AddPhotoButton({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} style={s.button} onPress={onPress}>
      <Text style={s.plus}>＋</Text>
      <Text style={type.strong} numberOfLines={1}>{label}</Text>
    </Pressable>
  );
}

const s = themed(() => StyleSheet.create({
  button: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.sm, minHeight: 56, borderRadius: radius.md, borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.primary },
  plus: { fontSize: 24, lineHeight: 26, color: colors.primary },
}));
