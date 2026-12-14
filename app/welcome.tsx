import { useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BuildingLogo } from '../src/components/BuildingLogo';
import { peekAfterSignIn } from '../src/features/auth/afterSignIn';
import { changeLanguage } from '../src/features/auth/useChangeLanguage';
import { useSession } from '../src/features/auth/useSession';
import { colors, fonts, radius, space, themed } from '../src/lib/theme';

// The first screen on opening the app. Signed out, it offers the ways in; signed
// in, it only plays the logo and carries on.
export default function Welcome() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { session } = useSession();
  // This screen can stay mounted under others, so act only while it is on top.
  const onTop = (useSegments() as string[])[0] === 'welcome';
  const [built, setBuilt] = useState(false);
  const [shown] = useState(() => new Animated.Value(0));
  const onBuilt = useCallback(() => setBuilt(true), []);
  const signedIn = !!session;

  const enter = useCallback(() => router.replace(peekAfterSignIn() ?? '/'), [router]);

  useEffect(() => {
    if (built) Animated.timing(shown, { toValue: 1, duration: 350, useNativeDriver: true }).start();
  }, [built, shown]);

  useEffect(() => {
    if (!built || !signedIn || !onTop) return;
    const timer = setTimeout(enter, 700);
    return () => clearTimeout(timer);
  }, [built, signedIn, onTop, enter]);

  const rise = { opacity: shown, transform: [{ translateY: shown.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }) }] };

  return (
    <View style={[s.page, { paddingTop: insets.top + space.md, paddingBottom: insets.bottom + space.lg }]}>
      {onTop ? <StatusBar style="light" /> : null}
      <Animated.View style={[s.langs, { opacity: shown }, signedIn && s.hidden]}>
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

      {/* Signed in there is nothing to choose, so a tap skips ahead. */}
      <Pressable style={s.brand} disabled={!signedIn} onPress={enter}>
        <BuildingLogo size={190} onBuilt={onBuilt} />
        <Animated.View style={[s.words, rise]}>
          <Text style={s.name}>bookiraj</Text>
          <Text style={s.tagline}>{t('welcome.tagline')}</Text>
        </Animated.View>
      </Pressable>

      <Animated.View style={[s.actions, rise, signedIn && s.hidden]}>
        <Pressable accessibilityRole="button" style={s.primary} onPress={() => router.push('/(auth)/sign-in')}>
          <Text style={s.primaryText}>{t('auth.signIn')}</Text>
        </Pressable>
        <Pressable accessibilityRole="button" style={s.secondary} onPress={() => router.push('/(auth)/sign-up')}>
          <Text style={s.secondaryText}>{t('auth.signUp')}</Text>
        </Pressable>
        <Pressable accessibilityRole="button" style={s.browse} onPress={() => router.replace('/')}>
          <Text style={s.browseText}>{t('auth.browse')}</Text>
        </Pressable>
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
  // Keeps its space, so the logo sits in the same place either way.
  hidden: { opacity: 0, pointerEvents: 'none' },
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
