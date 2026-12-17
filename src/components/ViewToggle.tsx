import { SymbolView } from 'expo-symbols';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet } from 'react-native';

import { colors, radius, themed } from '../lib/theme';

// One button inside the search bar. It shows the view you would switch to: the map while on the list, the list while on the map.
export function ViewToggle({ list, onChange }: { list: boolean; onChange: (list: boolean) => void }) {
  const { t } = useTranslation();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={t(list ? 'salons.map' : 'salons.list')} hitSlop={6} onPress={() => onChange(!list)} style={s.btn}>
      <SymbolView
        name={list ? { ios: 'map', android: 'map', web: 'map' } : { ios: 'list.bullet', android: 'list', web: 'list' }}
        size={22}
        tintColor={colors.onPrimary}
      />
    </Pressable>
  );
}

const s = themed(() => StyleSheet.create({
  btn: { width: 44, height: 44, borderRadius: radius.pill, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
}));
