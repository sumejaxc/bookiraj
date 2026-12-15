import { useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';

import { colors, themed } from '../../lib/theme';
import { useFavourites } from './useFavourites';

// The heart on a salon. Saving needs an account, so signed out it asks to sign in.
export function SaveButton({ salonId, name, style }: { salonId: string; name: string; style?: StyleProp<ViewStyle> }) {
  const { t } = useTranslation();
  const router = useRouter();
  const { signedIn, ids, set } = useFavourites();
  const on = ids.includes(salonId);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${t(on ? 'saved.remove' : 'saved.add')}: ${name}`}
      accessibilityState={{ selected: on }}
      hitSlop={8}
      style={[s.heart, style]}
      onPress={() => (signedIn ? set(salonId, !on) : router.push('/(auth)/sign-in'))}
    >
      <SymbolView
        name={on ? { ios: 'heart.fill', android: 'favorite', web: 'favorite' } : { ios: 'heart', android: 'favorite_border', web: 'favorite_border' }}
        size={20}
        tintColor={on ? colors.danger : colors.primary}
      />
    </Pressable>
  );
}

const s = themed(() => StyleSheet.create({
  heart: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.background, alignItems: 'center', justifyContent: 'center', boxShadow: '0 2px 8px rgba(33, 26, 41, 0.18)' },
}));
