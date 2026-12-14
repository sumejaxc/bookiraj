import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { Pressable, ScrollView, StyleSheet, Text, View, type ScrollViewProps } from 'react-native';

import { useTabSpace } from '../lib/tabSpace';
import { colors, radius, space, themed, type } from '../lib/theme';

// A screen made of panels: the page colour behind, room for the tab bar below.
export function Page({ children, contentContainerStyle, ...rest }: ScrollViewProps) {
  const tabSpace = useTabSpace();
  return (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      style={s.page}
      contentContainerStyle={[s.content, { paddingBottom: space.xl + tabSpace }, contentContainerStyle]}
      {...rest}
    >
      {children}
    </ScrollView>
  );
}

export function Panel({ title, children }: { title?: string; children: React.ReactNode }) {
  return (
    <View style={s.panel}>
      {title ? <Text style={type.heading}>{title}</Text> : null}
      {children}
    </View>
  );
}

export const Menu = ({ children }: { children: React.ReactNode }) => <View style={s.menu}>{children}</View>;

type RowProps = {
  icon: SymbolViewProps['name'];
  label: string;
  onPress: () => void;
  value?: string;
  danger?: boolean;
};

export function MenuRow({ icon, label, onPress, value, danger }: RowProps) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [s.row, pressed && s.pressed]}>
      <View style={s.icon}>
        <SymbolView name={icon} tintColor={danger ? colors.danger : colors.primary} size={20} />
      </View>
      <Text style={[s.label, danger && s.danger]}>{label}</Text>
      {value ? <Text style={type.muted}>{value}</Text> : null}
      {danger ? null : <Text style={s.chevron}>›</Text>}
    </Pressable>
  );
}

const s = themed(() => StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.page },
  content: { padding: space.lg, gap: space.md, width: '100%', maxWidth: 640, alignSelf: 'center' },
  panel: { backgroundColor: colors.background, borderRadius: radius.lg, padding: space.lg, gap: space.md },
  menu: { backgroundColor: colors.background, borderRadius: radius.lg, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 60, paddingHorizontal: space.lg },
  icon: { width: 36, height: 36, borderRadius: radius.md, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  label: { ...type.strong, flex: 1 },
  pressed: { backgroundColor: colors.surface },
  danger: { color: colors.danger },
  chevron: { fontSize: 22, color: colors.textMuted },
}));
