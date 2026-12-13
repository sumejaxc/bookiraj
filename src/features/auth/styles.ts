import { StyleSheet } from 'react-native';

import { colors } from '../../lib/theme';

export const formStyles = StyleSheet.create({
  screen: { flex: 1, padding: 24, justifyContent: 'center', gap: 12, backgroundColor: colors.background },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    color: colors.text,
    backgroundColor: colors.background,
  },
  button: { backgroundColor: colors.primary, borderRadius: 8, padding: 14, alignItems: 'center' },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '600' },
  link: { color: colors.primary, textAlign: 'center', padding: 8 },
  error: { color: colors.danger },
  text: { fontSize: 16, color: colors.text },
  muted: { color: colors.textMuted },
});
