import { useQueryClient } from '@tanstack/react-query';
import { Link, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';

import { setProfileLocale, signOut } from '../../src/api/auth';
import { useSession } from '../../src/features/auth/useSession';
import { formStyles as s } from '../../src/features/auth/styles';
import { SALONS_QUERY_KEY, setSelectedSalon, useMode } from '../../src/features/mode/useMode';
import { setLanguage } from '../../src/lib/i18n';

export default function Profile() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { session } = useSession();
  const { mode, canUseSalon, salons, salonId, setMode } = useMode();

  async function changeLanguage(lang: 'bs' | 'en') {
    await setLanguage(lang);
    try {
      await setProfileLocale(lang);
    } catch {
      // Language still changed locally; the profile copy is retried on next change.
    }
  }

  async function doSignOut() {
    await signOut();
    queryClient.removeQueries({ queryKey: SALONS_QUERY_KEY });
    router.replace('/');
  }

  return (
    <View style={s.screen}>
      <Text style={s.text}>{t('profile.language')}</Text>
      <View style={{ flexDirection: 'row', gap: 12 }}>
        {(['bs', 'en'] as const).map((lang) => (
          <Pressable key={lang} onPress={() => changeLanguage(lang)}>
            <Text style={[s.text, i18n.language === lang && { fontWeight: '700' }]}>
              {t(`profile.${lang}`)}
            </Text>
          </Pressable>
        ))}
      </View>

      {!session ? (
        <>
          <Text style={s.text}>{t('profile.signInPrompt')}</Text>
          <Link href="/(auth)/sign-in" style={s.link}>
            {t('auth.signIn')}
          </Link>
          <Link href="/(auth)/sign-up" style={s.link}>
            {t('auth.signUp')}
          </Link>
        </>
      ) : (
        <>
          {canUseSalon ? (
            <Pressable
              style={s.button}
              onPress={() => {
                const next = mode === 'salon' ? 'client' : 'salon';
                setMode(next);
                // To salon: AuthGate's group routing navigates. To client: the gate
                // leaves a member in (salon), so go to (client) here.
                if (next === 'client') router.replace('/(client)');
              }}
            >
              <Text style={s.buttonText}>
                {mode === 'salon' ? t('profile.switchToClient') : t('profile.switchToSalon')}
              </Text>
            </Pressable>
          ) : null}
          {salons.length > 1
            ? salons.map((salon) => (
                <Pressable key={salon.id} onPress={() => setSelectedSalon(salon.id)}>
                  <Text style={[s.text, salon.id === salonId && { fontWeight: '700' }]}>{salon.name}</Text>
                </Pressable>
              ))
            : null}
          <Link href="/onboarding/create-salon" style={s.link}>
            {t('profile.registerSalon')}
          </Link>
          <Pressable onPress={doSignOut}>
            <Text style={s.link}>{t('auth.signOut')}</Text>
          </Pressable>
        </>
      )}
    </View>
  );
}
