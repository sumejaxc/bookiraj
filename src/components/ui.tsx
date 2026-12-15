import { Image } from 'expo-image';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { colors, fonts, radius, space, type, themed } from '../lib/theme';

type ButtonProps = {
  label: string;
  onPress: () => void;
  variant?: 'solid' | 'soft' | 'danger';
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
};

export function Button({ label, onPress, variant = 'solid', disabled, style }: ButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [s.button, s[variant], (pressed || disabled) && s.dim, style]}
    >
      <Text style={[s.buttonText, variant === 'soft' && s.softText]}>{label}</Text>
    </Pressable>
  );
}

export function Chip({ label, on, onPress, raised }: { label: string; on: boolean; onPress: () => void; raised?: boolean }) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: on }} onPress={onPress} style={[s.chip, raised && s.chipRaised, on && s.chipOn]}>
      <Text style={[s.chipText, on && s.chipTextOn]}>{label}</Text>
    </Pressable>
  );
}

// Without a photo, each salon or person keeps one of these colours.
export const TINTS = ['#4e2a6e', '#1f6f6b', '#9c3f5f', '#8a5a14', '#35508f'];
export const tintFor = (name: string) => TINTS[[...name].reduce((n, c) => n + c.charCodeAt(0), 0) % TINTS.length];

// A photo, or the name's first letter when there is none.
export function Photo({ uri, name, style, color }: { uri: string | null; name: string; style: StyleProp<ViewStyle>; color?: string }) {
  return (
    <View style={[s.photo, !uri && { backgroundColor: color ?? tintFor(name) }, style]}>
      {uri ? (
        <Image source={{ uri }} style={StyleSheet.absoluteFill} contentFit="cover" transition={150} />
      ) : (
        <Text style={s.initial} accessibilityElementsHidden importantForAccessibility="no">
          {name.trim().charAt(0).toUpperCase()}
        </Text>
      )}
    </View>
  );
}

const s = themed(() => StyleSheet.create({
  button: { borderRadius: radius.pill, minHeight: 48, paddingHorizontal: space.xl, alignItems: 'center', justifyContent: 'center' },
  solid: { backgroundColor: colors.primary },
  soft: { backgroundColor: colors.surface },
  danger: { backgroundColor: colors.danger },
  dim: { opacity: 0.55 },
  buttonText: { color: colors.onPrimary, fontSize: 16, fontWeight: '700' },
  softText: { color: colors.primary },
  chip: { borderRadius: radius.pill, backgroundColor: colors.surface, paddingHorizontal: space.lg, minHeight: 38, justifyContent: 'center' },
  chipRaised: { backgroundColor: colors.background, boxShadow: '0 2px 8px rgba(33, 26, 41, 0.16)' },
  chipOn: { backgroundColor: colors.primary },
  chipText: { ...type.strong, fontSize: 14 },
  chipTextOn: { color: colors.onPrimary },
  photo: { backgroundColor: colors.surface, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  initial: { fontSize: 28, fontFamily: fonts.display, color: colors.onBrand },
}));
