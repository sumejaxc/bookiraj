import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, radius, space, type, themed } from '../lib/theme';

type Props = { visible: boolean; title: string; onClose: () => void; children: React.ReactNode; footer?: React.ReactNode };

// A panel from the bottom for picking one thing.
export function Sheet({ visible, title, onClose, children, footer }: Props) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={s.shade} onPress={onClose} accessibilityElementsHidden />
      <View style={[s.panel, { paddingBottom: insets.bottom + space.lg }]}>
        <View style={s.grip} />
        <Text style={type.heading}>{title}</Text>
        <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" style={s.body} contentContainerStyle={{ gap: space.md }}>{children}</ScrollView>
        {footer}
      </View>
    </Modal>
  );
}

export function Option({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: on }} onPress={onPress} style={s.option}>
      <Text style={[type.strong, { flex: 1 }, on && { color: colors.primary }]}>{label}</Text>
      {on ? <Text style={s.check}>✓</Text> : null}
    </Pressable>
  );
}

const s = themed(() => StyleSheet.create({
  shade: { flex: 1, backgroundColor: 'rgba(33, 26, 41, 0.35)' },
  panel: { maxHeight: '90%', backgroundColor: colors.background, borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: space.xl, paddingTop: space.md, gap: space.md },
  body: { flexGrow: 0, flexShrink: 1 },
  grip: { alignSelf: 'center', width: 40, height: 5, borderRadius: radius.pill, backgroundColor: colors.border },
  option: { flexDirection: 'row', alignItems: 'center', minHeight: 48 },
  check: { color: colors.primary, fontSize: 18, fontWeight: '800' },
}));
