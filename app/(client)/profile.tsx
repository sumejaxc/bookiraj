import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { getProfile, setProfileLocale, signOut } from '../../src/api/auth';
import { useSession } from '../../src/features/auth/useSession';
import { SALONS_QUERY_KEY, setSelectedSalon, useMode } from '../../src/features/mode/useMode';
import { setLanguage } from '../../src/lib/i18n';
import { useTabSpace } from '../../src/lib/tabSpace';
import { LogoMark } from '../../src/components/Logo';
import { Button, Chip, Photo } from '../../src/components/ui';
import { colors, radius, space, type } from '../../src/lib/theme';

export default function Profile() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const queryClient = useQueryClient();
  const tabSpace = useTabSpace();
  const { session } = useSession();
  const { mode, canUseSalon, salons, salonId, setMode } = useMode();
  const uid = session?.user.id;
  const profile = useQuery({ queryKey: ['profile', uid], queryFn: () => getProfile(uid!), enabled: !!uid });
  const email = session?.user.email ?? '';
  const name = profile.data?.full_name || email;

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

  const row = (label: string, onPress: () => void, danger?: boolean) => (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [s.row, pressed && s.pressed]}>
      <Text style={[type.strong, { flex: 1 }, danger && s.danger]}>{label}</Text>
      <Text style={s.chevron}>›</Text>
    </Pressable>
  );

  return (
    <ScrollView style={{ backgroundColor: colors.background }} contentContainerStyle={[s.screen, { paddingBottom: space.xxl + tabSpace }]}>
      {session ? (
        <View style={s.header}>
          <Photo uri={null} name={name || '?'} style={s.avatar} />
          <Text style={type.title}>{name}</Text>
          <Text style={type.muted}>{email}</Text>
          {profile.data?.phone ? <Text style={type.muted}>{profile.data.phone}</Text> : null}
        </View>
      ) : (
        <View style={s.signedOut}>
          <View style={{ alignItems: 'center' }}>
            <LogoMark size={72} />
          </View>
          <Text style={[type.heading, { textAlign: 'center' }]}>{t('profile.signInPrompt')}</Text>
          <Button label={t('auth.signIn')} onPress={() => router.push('/(auth)/sign-in')} />
          <Button label={t('auth.signUp')} variant="soft" onPress={() => router.push('/(auth)/sign-up')} />
        </View>
      )}

      <Text style={s.heading}>{t('profile.language')}</Text>
      <View style={s.chips}>
        {(['bs', 'en'] as const).map((lang) => (
          <Chip key={lang} label={t(`profile.${lang}`)} on={i18n.language === lang} onPress={() => changeLanguage(lang)} />
        ))}
      </View>

      {session && salons.length > 1 ? (
        <>
          <Text style={s.heading}>{t('profile.salon')}</Text>
          <View style={s.chips}>
            {salons.map((salon) => (
              <Chip key={salon.id} label={salon.name} on={salon.id === salonId} onPress={() => setSelectedSalon(salon.id)} />
            ))}
          </View>
        </>
      ) : null}

      {session ? (
        <View style={s.group}>
          {canUseSalon
            ? row(mode === 'salon' ? t('profile.switchToClient') : t('profile.switchToSalon'), () => {
                const next = mode === 'salon' ? 'client' : 'salon';
                setMode(next);
                // To salon: AuthGate's group routing navigates. To client: the gate
                // leaves a member in (salon), so go to (client) here.
                if (next === 'client') router.replace('/(client)');
              })
            : null}
          {row(t('profile.registerSalon'), () => router.push('/onboarding/create-salon'))}
          {row(t('auth.signOut'), doSignOut, true)}
        </View>
      ) : null}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  screen: { padding: space.lg, gap: space.md, paddingBottom: space.xxl },
  header: { alignItems: 'center', gap: space.xs, paddingVertical: space.lg },
  avatar: { width: 88, height: 88, borderRadius: 44, marginBottom: space.sm },
  signedOut: { gap: space.md },
  heading: { ...type.heading, marginTop: space.md },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  group: { marginTop: space.lg, backgroundColor: colors.surface, borderRadius: radius.lg, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 56, paddingHorizontal: space.lg },
  pressed: { backgroundColor: colors.border },
  danger: { color: colors.danger },
  chevron: { fontSize: 22, color: colors.textMuted },
});
