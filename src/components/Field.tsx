import { StyleSheet, Text, TextInput, View, type StyleProp, type TextInputProps, type ViewStyle } from 'react-native';

import { colors, themed } from '../lib/theme';

type Props = TextInputProps & { label: string; containerStyle?: StyleProp<ViewStyle> };

// A visible label above a text input; the input carries the same text as its accessibility label.
export function Field({ label, containerStyle, style, ...rest }: Props) {
  return (
    <View style={[styles.wrap, containerStyle]}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        placeholder={label}
        placeholderTextColor={colors.placeholder}
        {...rest}
        style={[styles.input, style]}
      />
    </View>
  );
}

const styles = themed(() => StyleSheet.create({
  wrap: { gap: 4 },
  label: { color: colors.text, fontSize: 14, fontWeight: '600' },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    padding: 14,
    fontSize: 16,
    color: colors.text,
    backgroundColor: colors.background,
  },
}));
