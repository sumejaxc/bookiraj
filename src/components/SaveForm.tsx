import { useNavigation } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Animated, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTabSpace } from '../lib/tabSpace';
import { colors, radius, space, themed } from '../lib/theme';
import { Button } from './ui';

// Leaving with unsaved changes asks first.
export function useUnsavedGuard(dirty: boolean) {
  const { t } = useTranslation();
  // Typed loosely: expo-router's navigation type doesn't list the beforeRemove event.
  const navigation = useNavigation() as unknown as {
    addListener: (name: 'beforeRemove', cb: (e: { preventDefault: () => void; data: { action: unknown } }) => void) => () => void;
    dispatch: (action: unknown) => void;
  };
  useEffect(() => {
    if (!dirty) return;
    return navigation.addListener('beforeRemove', (e) => {
      e.preventDefault();
      Alert.alert(t('setup.leaveTitle'), t('setup.leaveBody'), [
        { text: t('setup.stay'), style: 'cancel' },
        { text: t('setup.leave'), style: 'destructive', onPress: () => navigation.dispatch(e.data.action) },
      ]);
    });
  }, [dirty, navigation, t]);
}

// The button that ends a form: solid when there is something to save, quiet when everything is saved.
export function SaveButton({ dirty, busy, disabled, onSave }: { dirty: boolean; busy?: boolean; disabled?: boolean; onSave: () => void }) {
  const { t } = useTranslation();
  return <Button label={busy ? t('setup.saving') : t('setup.save')} variant={dirty ? 'solid' : 'soft'} disabled={disabled || busy} onPress={onSave} />;
}

// Room for a screen to leave under its content so the pinned button never covers a field.
export function useFooterSpace(): number {
  return 88 + useTabSpace();
}

// The save button pinned to the bottom, above the floating menu, so it is in view while editing.
export function SaveFooter(props: { dirty: boolean; busy?: boolean; disabled?: boolean; onSave: () => void }) {
  const insets = useSafeAreaInsets();
  const tabSpace = useTabSpace();
  return (
    <View pointerEvents="box-none" style={[s.footer, { bottom: (tabSpace || Math.max(insets.bottom, 12)) + space.sm }]}>
      <View style={s.footerShadow}><SaveButton {...props} /></View>
    </View>
  );
}

// A short "Saved" that drops in from the top after a save, then leaves.
export function SavedToast({ savedAt }: { savedAt?: number | null }) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const drop = useRef(new Animated.Value(0)).current;
  const [shown, setShown] = useState(false);
  useEffect(() => {
    if (!savedAt) return;
    setShown(true);
    const run = Animated.sequence([
      Animated.spring(drop, { toValue: 1, useNativeDriver: true, speed: 16, bounciness: 8 }),
      Animated.delay(1600),
      Animated.timing(drop, { toValue: 0, duration: 220, useNativeDriver: true }),
    ]);
    run.start(({ finished }) => finished && setShown(false));
    // Leaving the screen (or saving again) ends it, so nothing runs on after it.
    return () => run.stop();
  }, [savedAt, drop]);
  if (!shown) return null;
  return (
    <Animated.View
      pointerEvents="none"
      accessibilityLiveRegion="polite"
      style={[s.toast, { top: space.sm, opacity: drop, transform: [{ translateY: drop.interpolate({ inputRange: [0, 1], outputRange: [-24, 0] }) }] }]}
    >
      <SymbolView name={{ ios: 'checkmark.circle.fill', android: 'check_circle', web: 'check_circle' }} size={20} tintColor="#fff" />
      <Text style={s.toastText}>{t('setup.saved')}</Text>
    </Animated.View>
  );
}

const s = themed(() => StyleSheet.create({
  footer: { position: 'absolute', left: space.lg, right: space.lg },
  footerShadow: { borderRadius: radius.pill, boxShadow: '0 10px 24px rgba(33, 26, 41, 0.22)', backgroundColor: colors.page },
  toast: { position: 'absolute', alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingVertical: space.md, paddingHorizontal: space.lg, borderRadius: radius.pill, backgroundColor: '#2e7d4f', boxShadow: '0 8px 20px rgba(20, 60, 36, 0.3)' },
  toastText: { color: '#fff', fontSize: 15, fontWeight: '800' },
}));
