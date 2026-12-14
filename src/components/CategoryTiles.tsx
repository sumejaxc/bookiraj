import { Image } from 'expo-image';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { CATEGORIES, CATEGORY_PICTURES, type Category } from '../lib/categories';
import { colors, radius, space, type, themed } from '../lib/theme';

type Props = {
  selected: readonly string[];
  onToggle: (c: Category) => void;
  // A single scrolling row, for filtering.
  row?: boolean;
  order?: readonly Category[];
};

export function CategoryTiles({ selected, onToggle, row, order = CATEGORIES }: Props) {
  const { t } = useTranslation();
  const tiles = order.map((c) => {
    const on = selected.includes(c);
    return (
      <Pressable
        key={c}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: on }}
        onPress={() => onToggle(c)}
        style={row ? s.item : s.tile}
      >
        <View style={[s.frame, row ? s.small : s.large, on && s.frameOn]}>
          <Image source={CATEGORY_PICTURES[c]} style={s.picture} contentFit="cover" />
        </View>
        <Text style={[row ? s.smallLabel : type.strong, on && s.labelOn]} numberOfLines={1}>{t(`categories.${c}`)}</Text>
      </Pressable>
    );
  });
  return row ? (
    <ScrollView keyboardShouldPersistTaps="handled" horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.rowWrap}>{tiles}</ScrollView>
  ) : (
    <View style={s.grid}>{tiles}</View>
  );
}

const s = themed(() => StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
  tile: { width: '47%', flexGrow: 1, gap: space.sm },
  item: { width: 80, alignItems: 'center', gap: 6 },
  rowWrap: { gap: space.sm, paddingHorizontal: space.lg },
  frame: { borderWidth: 3, borderColor: 'transparent', padding: 2, overflow: 'hidden' },
  small: { width: 76, height: 76, borderRadius: 24 },
  large: { width: '100%', aspectRatio: 1.15, borderRadius: radius.lg },
  frameOn: { borderColor: colors.primary },
  picture: { flex: 1, borderRadius: radius.md },
  smallLabel: { fontSize: 12, fontWeight: '600', color: colors.text },
  labelOn: { color: colors.primary, fontWeight: '800' },
}));
