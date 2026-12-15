import { useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BuildingLogo } from '../../components/BuildingLogo';
import { peekAfterSignIn } from '../auth/afterSignIn';
import { changeLanguage } from '../auth/useChangeLanguage';
import { useSession } from '../auth/useSession';
import { colors, fonts, radius, space, themed } from '../../lib/theme';

// The first screen on opening the app, and where signing out lands. It stays
// until the visitor picks a way in: signed out that is signing in, up or
// browsing; signed in, just continuing.
// With `onLeave` it lies over the app as the opening screen; without, it is a route.
export function WelcomeScreen({ onLeave }: { onLeave?: () => void }) {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { session } = useSession();
  // As a route it can stay mounted under others, which keep their own status bar.
  const onTop = (useSegments() as string[])[0] === 'welcome' || !!onLeave;
  const [built, setBuilt] = useState(false);
  const [shown] = useState(() => new Animated.Value(0));
  const onBuilt = useCallback(() => setBuilt(true), []);
  const signedIn = !!session;

  // Over the app, leaving is enough: what lies under is already the right place.
  const enter = () => (onLeave ? onLeave() : router.replace(peekAfterSignIn() ?? '/'));
  const go = (to: '/(auth)/sign-in' | '/(auth)/sign-up') => {
    onLeave?.();
    router.push(to);
  };

  useEffect(() => {
    if (built) Animated.timing(shown, { toValue: 1, duration: 350, useNativeDriver: true }).start();
  }, [built, shown]);

  const rise = { opacity: shown, transform: [{ translateY: shown.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }) }] };

  return (
    <View style={[s.page, { paddingTop: insets.top + space.md, paddingBottom: insets.bottom + space.lg }]}>
      {onTop ? <StatusBar style="light" /> : null}
      <Animated.View style={[s.langs, { opacity: shown }]}>
        {(['bs', 'en'] as const).map((lang) => (
          <Pressable
            key={lang}
            accessibilityRole="button"
            accessibilityLabel={t(`profile.${lang}`)}
            accessibilityState={{ selected: i18n.language === lang }}
            onPress={() => changeLanguage(lang)}
            style={[s.lang, i18n.language === lang && s.langOn]}
          >
            <Text style={[s.langText, i18n.language === lang && { color: colors.brand }]}>{lang.toUpperCase()}</Text>
          </Pressable>
        ))}
      </Animated.View>

      <View style={s.brand}>
        <BuildingLogo size={190} onBuilt={onBuilt} />
        <Animated.View style={[s.words, rise]}>
          <Text style={s.name}>bookiraj</Text>
          <Text style={s.tagline}>{t('welcome.tagline')}</Text>
        </Animated.View>
      </View>

      <Animated.View style={[s.actions, rise]}>
        {signedIn ? (
          <Pressable accessibilityRole="button" style={s.primary} onPress={enter}>
            <Text style={s.primaryText}>{t('welcome.enter')}</Text>
          </Pressable>
        ) : (
          <>
            <Pressable accessibilityRole="button" style={s.primary} onPress={() => go('/(auth)/sign-in')}>
              <Text style={s.primaryText}>{t('auth.signIn')}</Text>
            </Pressable>
            <Pressable accessibilityRole="button" style={s.secondary} onPress={() => go('/(auth)/sign-up')}>
              <Text style={s.secondaryText}>{t('auth.signUp')}</Text>
            </Pressable>
            <Pressable accessibilityRole="button" style={s.browse} onPress={() => (onLeave ? onLeave() : router.replace('/'))}>
              <Text style={s.browseText}>{t('auth.browse')}</Text>
            </Pressable>
          </>
        )}
      </Animated.View>
    </View>
  );
}

const s = themed(() => StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.brand, paddingHorizontal: space.xl },
  langs: { alignSelf: 'flex-end', flexDirection: 'row', backgroundColor: 'rgba(255,255,255,0.14)', borderRadius: radius.pill, padding: 3 },
  lang: { minWidth: 44, minHeight: 36, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  langOn: { backgroundColor: colors.onBrand },
  langText: { color: colors.onBrand, fontWeight: '700', fontSize: 13 },
  brand: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.md },
  words: { alignItems: 'center', gap: space.md },
  name: { fontFamily: fonts.display, fontSize: 48, color: colors.onBrand },
  tagline: { fontSize: 17, lineHeight: 24, color: colors.onBrand, opacity: 0.85, textAlign: 'center', maxWidth: 280 },
  actions: { gap: space.sm, width: '100%', maxWidth: 440, alignSelf: 'center' },
  primary: { minHeight: 54, borderRadius: radius.pill, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
  primaryText: { fontSize: 17, fontWeight: '800', color: colors.onAccent },
  secondary: { minHeight: 54, borderRadius: radius.pill, backgroundColor: '#ffffff', alignItems: 'center', justifyContent: 'center' },
  secondaryText: { fontSize: 17, fontWeight: '800', color: colors.brand },
  browse: { minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  browseText: { color: colors.onBrand, fontWeight: '700' },
}));
