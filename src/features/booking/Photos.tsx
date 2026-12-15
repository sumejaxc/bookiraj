import { useQuery } from '@tanstack/react-query';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { SymbolView } from 'expo-symbols';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { bookingPhotoUrls } from '../../api/booking';
import { colors, radius, space, themed, type } from '../../lib/theme';

export const MAX_PHOTOS = 3;

// Choosing the pictures to send with a booking, before it exists.
export function PhotoPicker({ uris, onChange }: { uris: string[]; onChange: (uris: string[]) => void }) {
  const { t } = useTranslation();
  async function add() {
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.7, allowsMultipleSelection: true, selectionLimit: MAX_PHOTOS - uris.length });
    if (res.canceled) return;
    onChange([...uris, ...res.assets.map((a) => a.uri)].slice(0, MAX_PHOTOS));
  }
  return (
    <View style={s.row}>
      {uris.map((uri) => (
        <View key={uri} style={s.box}>
          <Image source={{ uri }} style={s.fill} contentFit="cover" />
          <Pressable accessibilityRole="button" accessibilityLabel={t('booking.removePhoto')} style={s.x} onPress={() => onChange(uris.filter((u) => u !== uri))}>
            <SymbolView name={{ ios: 'xmark', android: 'close', web: 'close' }} size={12} tintColor="#fff" />
          </Pressable>
        </View>
      ))}
      {uris.length < MAX_PHOTOS ? (
        <Pressable accessibilityRole="button" accessibilityLabel={t('booking.addPhoto')} style={[s.box, s.add]} onPress={add}>
          <SymbolView name={{ ios: 'camera', android: 'photo_camera', web: 'photo_camera' }} size={24} tintColor={colors.primary} />
          <Text style={[type.muted, s.addText]}>{t('booking.addPhoto')}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

// The pictures already on a booking, for the client and the salon.
export function BookingPhotos({ paths }: { paths: string[] }) {
  const urls = useQuery({ queryKey: ['booking-photos', paths], queryFn: () => bookingPhotoUrls(paths), enabled: paths.length > 0, staleTime: 30 * 60 * 1000 });
  if (!paths.length) return null;
  return (
    <View style={s.row}>
      {(urls.data ?? paths.map(() => '')).map((uri, i) => (
        <View key={paths[i]} style={s.box}>{uri ? <Image source={{ uri }} style={s.fill} contentFit="cover" /> : null}</View>
      ))}
    </View>
  );
}

const s = themed(() => StyleSheet.create({
  row: { flexDirection: 'row', gap: space.sm, flexWrap: 'wrap' },
  box: { width: 96, height: 96, borderRadius: radius.md, overflow: 'hidden', backgroundColor: colors.tint },
  fill: { flex: 1 },
  add: { alignItems: 'center', justifyContent: 'center', gap: 4, borderWidth: 1.5, borderColor: colors.primary, borderStyle: 'dashed', backgroundColor: colors.background },
  addText: { fontSize: 11, textAlign: 'center' },
  x: { position: 'absolute', top: 4, right: 4, width: 22, height: 22, borderRadius: 11, backgroundColor: 'rgba(20,12,28,0.7)', alignItems: 'center', justifyContent: 'center' },
}));
