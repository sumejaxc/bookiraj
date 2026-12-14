import { SymbolView } from 'expo-symbols';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, space, type, themed } from '../lib/theme';

type Props = { title: string; onBack: () => void; onClose?: () => void; background?: string };

// Our own top bar: it always sits below the status bar, and the arrow is centred.
export function ScreenHeader({ title, onBack, onClose, background = colors.background }: Props) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  return (
    <View style={[s.bar, { paddingTop: insets.top + space.sm, backgroundColor: background }]}>
      <Pressable accessibilityRole="button" accessibilityLabel={t('booking.back')} hitSlop={8} onPress={onBack} style={s.back}>
        <SymbolView name={{ ios: 'chevron.left', android: 'arrow_back', web: 'arrow_back' }} tintColor={colors.primary} size={20} />
      </Pressable>
      <Text style={s.title} numberOfLines={1}>{title}</Text>
      {onClose ? (
        <Pressable accessibilityRole="button" accessibilityLabel={t('booking.close')} hitSlop={8} onPress={onClose} style={s.back}>
          <SymbolView name={{ ios: 'xmark', android: 'close', web: 'close' }} tintColor={colors.primary} size={18} />
        </Pressable>
      ) : (
        // Same width as the button, so the title is centred on the screen.
        <View style={s.side} />
      )}
    </View>
  );
}

const s = themed(() => StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.lg, paddingBottom: space.sm },
  back: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.background, alignItems: 'center', justifyContent: 'center', boxShadow: '0 2px 10px rgba(33, 26, 41, 0.14)' },
  side: { width: 44 },
  title: { ...type.heading, flex: 1, textAlign: 'center' },
}));
