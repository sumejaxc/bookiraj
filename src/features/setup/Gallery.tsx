import { Image } from 'expo-image';
import { SymbolView } from 'expo-symbols';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, radius, space, themed, type } from '../../lib/theme';

type Photo = { id: string; url: string };

type Props = {
  photos: Photo[];
  onAdd: () => void;
  onRemove: (id: string) => void;
};

const REMOVE = (label: string, onPress: () => void) => (
  <Pressable accessibilityRole="button" accessibilityLabel={label} hitSlop={8} style={s.remove} onPress={onPress}>
    <SymbolView name={{ ios: 'xmark', android: 'close', web: 'close' }} size={13} tintColor="#fff" weight="bold" />
  </Pressable>
);

// The salon's photos: the first is the cover, shown large; the rest sit in a grid under it, with the add tile last.
export function Gallery({ photos, onAdd, onRemove }: Props) {
  const { t } = useTranslation();
  const [cover, ...rest] = photos;

  const add = (small: boolean) => (
    <Pressable accessibilityRole="button" accessibilityLabel={t('setup.addPhoto')} style={[s.add, small ? s.tile : s.addBig]} onPress={onAdd}>
      <SymbolView name={{ ios: 'camera.fill', android: 'photo_camera', web: 'photo_camera' }} size={small ? 22 : 30} tintColor={colors.primary} />
      <Text style={small ? [type.muted, s.addText] : [type.strong, { color: colors.primary }]}>{small ? t('setup.addMore') : t('setup.addFirstPhoto')}</Text>
    </Pressable>
  );

  if (!cover) return add(false);

  return (
    <View style={{ gap: space.sm }}>
      <View style={s.cover}>
        <Image source={{ uri: cover.url }} style={StyleSheet.absoluteFill} contentFit="cover" />
        <Text style={s.badge}>{t('setup.cover')}</Text>
        {REMOVE(t('setup.removePhoto'), () => onRemove(cover.id))}
      </View>
      <View style={s.grid}>
        {rest.map((p) => (
          <View key={p.id} style={s.tile}>
            <Image source={{ uri: p.url }} style={StyleSheet.absoluteFill} contentFit="cover" />
            {REMOVE(t('setup.removePhoto'), () => onRemove(p.id))}
          </View>
        ))}
        {add(true)}
      </View>
    </View>
  );
}

const s = themed(() => StyleSheet.create({
  cover: { width: '100%', aspectRatio: 16 / 10, borderRadius: radius.lg, overflow: 'hidden', backgroundColor: colors.surface },
  badge: { position: 'absolute', left: space.md, bottom: space.md, overflow: 'hidden', backgroundColor: colors.accent, color: colors.onAccent, borderRadius: radius.pill, paddingHorizontal: space.md, paddingVertical: 4, fontSize: 12, fontWeight: '800' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  // Three to a row: 31% each leaves room for the two gaps.
  tile: { width: '31%', aspectRatio: 1, borderRadius: radius.md, overflow: 'hidden', backgroundColor: colors.surface },
  remove: { position: 'absolute', top: space.sm, right: space.sm, width: 28, height: 28, borderRadius: 14, backgroundColor: 'rgba(33, 26, 41, 0.62)', alignItems: 'center', justifyContent: 'center' },
  add: { alignItems: 'center', justifyContent: 'center', gap: space.xs, borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.primary, backgroundColor: colors.tint },
  addBig: { height: 170, borderRadius: radius.lg },
  addText: { color: colors.primary, fontSize: 12 },
}));
