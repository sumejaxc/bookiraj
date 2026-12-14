import { StyleSheet, Text, View } from 'react-native';

import { colors, space, type, themed } from '../lib/theme';
import { LogoMark } from './Logo';

// An empty screen says what will appear here and offers the way to get it.
export function EmptyState({ title, body, children }: { title: string; body: string; children: React.ReactNode }) {
  return (
    <View style={s.wrap}>
      <LogoMark size={72} />
      <Text style={s.title}>{title}</Text>
      <Text style={s.body}>{body}</Text>
      <View style={s.actions}>{children}</View>
    </View>
  );
}

const s = themed(() => StyleSheet.create({
  wrap: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.md, padding: space.xl, backgroundColor: colors.background },
  title: { ...type.title, textAlign: 'center' },
  body: { ...type.body, color: colors.textMuted, textAlign: 'center', maxWidth: 300 },
  actions: { alignSelf: 'stretch', gap: space.sm, marginTop: space.md },
}));
