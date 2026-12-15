import { StyleSheet } from 'react-native';

import { colors, radius, space, type, themed } from '../../lib/theme';

export const formStyles = themed(() => StyleSheet.create({
  screen: { flex: 1, padding: space.xl, justifyContent: 'center', gap: space.md, backgroundColor: colors.background },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: 14,
    fontSize: 16,
    color: colors.text,
    backgroundColor: colors.background,
  },
  button: { backgroundColor: colors.primary, borderRadius: radius.pill, padding: 15, alignItems: 'center' },
  buttonText: { color: colors.onPrimary, fontSize: 16, fontWeight: '700' },
  link: { color: colors.primary, fontWeight: '600', textAlign: 'center', padding: space.sm },
  error: { color: colors.danger },
  forgot: { color: colors.primary, fontWeight: '600', alignSelf: 'flex-end', paddingVertical: space.xs },
  text: type.body,
  muted: type.muted,
}));
