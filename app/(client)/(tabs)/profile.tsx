import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import type { SymbolViewProps } from 'expo-symbols';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { deleteAccount, getProfile, signOut } from '../../../src/api/auth';
import { useSession } from '../../../src/features/auth/useSession';
import { SALONS_QUERY_KEY, setSelectedSalon, useMode } from '../../../src/features/mode/useMode';
import { changeLanguage } from '../../../src/features/auth/useChangeLanguage';
import { Option, Sheet } from '../../../src/components/Sheet';
import { useTabSpace } from '../../../src/lib/tabSpace';
import { savePreference } from '../../../src/lib/preferences';
import { Menu, MenuRow } from '../../../src/components/Panel';
import { rpcErrorKey } from '../../../src/lib/errors';
import { LogoMark } from '../../../src/components/Logo';
import { Button, Chip, Photo } from '../../../src/components/ui';
import { changeMyAvatar, myAvatarUrl, removeMyAvatar } from '../../../src/api/avatar';
import { usePhotoCropper } from '../../../src/components/PhotoCropper';
import { colors, radius, setScheme, space, themed, type, useScheme, type Scheme } from '../../../src/lib/theme';

export default function Profile() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const queryClient = useQueryClient();
  const tabSpace = useTabSpace();
  const { session } = useSession();
  const { mode, canUseSalon, isOwner, salons, salonId, setMode } = useMode();
  const uid = session?.user.id;
  const profile = useQuery({ queryKey: ['profile', uid], queryFn: () => getProfile(uid!), enabled: !!uid });
  const cropper = usePhotoCropper();
  const avatar = useQuery({ queryKey: ['avatar', uid], queryFn: () => myAvatarUrl(uid!), enabled: !!uid, staleTime: 30 * 60 * 1000 });
  const email = session?.user.email ?? '';

  // Salons you book with see this picture on your reservation.
  async function changeAvatar() {
    if (!uid) return;
    try {
      const uri = await cropper.pick({ aspect: 1, round: true });
      if (!uri) return;
      await changeMyAvatar(uid, uri);
      await queryClient.invalidateQueries({ queryKey: ['avatar', uid] });
    } catch (e) {
      Alert.alert(t(`errors.${rpcErrorKey(e)}`));
    }
  }
  function avatarMenu() {
    Alert.alert(t('profile.photoTitle'), t('profile.photoBody'), [
      { text: t('profile.photoChange'), onPress: changeAvatar },
      ...(avatar.data ? [{ text: t('profile.photoRemove'), style: 'destructive' as const, onPress: async () => { await removeMyAvatar(uid!); await queryClient.invalidateQueries({ queryKey: ['avatar', uid] }); } }] : []),
      { text: t('bookings.cancelNo'), style: 'cancel' as const },
    ]);
  }
  const name = profile.data?.full_name || email;

  const [picking, setPicking] = useState<'language' | 'theme' | null>(null);
  const scheme = useScheme();
  const lang = i18n.language === 'en' ? 'en' : 'bs';

  // Asks first and says what goes: there is no way back.
  function askDelete() {
    Alert.alert(t('account.deleteTitle'), t('account.deleteBody'), [
      { text: t('bookings.cancelNo'), style: 'cancel' },
      {
        text: t('account.deleteYes'),
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteAccount();
          } catch (e) {
            Alert.alert(t(`errors.${rpcErrorKey(e)}`));
            return;
          }
          queryClient.clear();
          router.replace('/welcome');
        },
      },
    ]);
  }

  async function doSignOut() {
    await signOut();
    queryClient.removeQueries({ queryKey: SALONS_QUERY_KEY });
    router.replace('/welcome');
  }

  function chooseTheme(next: Scheme) {
    setPicking(null);
    setScheme(next);
    savePreference('theme', next);
  }

  const row = (icon: SymbolViewProps['name'], label: string, onPress: () => void, danger?: boolean, value?: string) => (
    <MenuRow icon={icon} label={label} onPress={onPress} danger={danger} value={value} />
  );

  return (
    <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" style={s.fill} contentContainerStyle={[s.screen, { paddingBottom: space.xxl + tabSpace }]}>
      {session ? (
        <View style={s.header}>
          <Pressable accessibilityRole="button" accessibilityLabel={t('profile.photoChange')} onPress={avatar.data ? avatarMenu : changeAvatar}>
            <Photo uri={avatar.data ?? null} name={name || '?'} style={s.avatar} />
            <View style={s.camera}><Text style={s.cameraText}>＋</Text></View>
          </Pressable>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={s.name} numberOfLines={2}>{name}</Text>
            {name !== email ? <Text style={s.contact} numberOfLines={1}>{email}</Text> : null}
            {profile.data?.phone ? <Text style={s.contact}>{profile.data.phone}</Text> : null}
          </View>
        </View>
      ) : (
        <View style={s.signedOut}>
          <View style={{ alignItems: 'center' }}>
            <LogoMark size={64} />
          </View>
          <Text style={[type.heading, { textAlign: 'center' }]}>{t('profile.signInPrompt')}</Text>
          <Button label={t('auth.signIn')} onPress={() => router.push('/(auth)/sign-in')} />
          <Button label={t('auth.signUp')} variant="soft" onPress={() => router.push('/(auth)/sign-up')} />
        </View>
      )}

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
        <Menu>
          {mode === 'salon' ? null : row({ ios: 'bookmark', android: 'bookmark', web: 'bookmark' }, t('saved.title'), () => router.push('/saved'))}
          {canUseSalon
            ? row({ ios: 'arrow.left.arrow.right', android: 'swap_horiz', web: 'swap_horiz' }, mode === 'salon' ? t('profile.switchToClient') : t('profile.switchToSalon'), () => {
                const next = mode === 'salon' ? 'client' : 'salon';
                setMode(next);
                // To salon: AuthGate's group routing navigates. To client: the gate
                // leaves a member in (salon), so go to (client) here.
                if (next === 'client') router.replace('/');
              })
            : null}
          {isOwner ? null : row({ ios: 'building.2', android: 'add_business', web: 'add_business' }, t('profile.registerSalon'), () => router.push('/onboarding/create-salon'))}
          {row({ ios: 'heart', android: 'favorite', web: 'favorite' }, t('profile.interests'), () => router.push({ pathname: '/interests', params: { edit: '1' } }))}
        </Menu>
      ) : null}

      <Text style={s.heading}>{t('profile.settings')}</Text>
      <Menu>
        {row({ ios: 'globe', android: 'language', web: 'language' }, t('profile.language'), () => setPicking('language'), false, t(`profile.${lang}`))}
        {row({ ios: 'moon', android: 'dark_mode', web: 'dark_mode' }, t('profile.theme'), () => setPicking('theme'), false, t(`profile.${scheme}`))}
      </Menu>

      {session ? (
        <Menu>
          {row({ ios: 'key', android: 'key', web: 'key' }, t('password.change'), () => router.push('/account/password'))}
          {row({ ios: 'rectangle.portrait.and.arrow.right', android: 'logout', web: 'logout' }, t('auth.signOut'), doSignOut, true)}
          {row({ ios: 'trash', android: 'delete', web: 'delete' }, t('account.delete'), askDelete, true)}
        </Menu>
      ) : null}

      <Sheet visible={picking === 'language'} title={t('profile.language')} onClose={() => setPicking(null)}>
        {(['bs', 'en'] as const).map((l) => (
          <Option key={l} label={t(`profile.${l}`)} on={lang === l} onPress={() => { setPicking(null); changeLanguage(l); }} />
        ))}
      </Sheet>
      <Sheet visible={picking === 'theme'} title={t('profile.theme')} onClose={() => setPicking(null)}>
        {(['light', 'dark'] as const).map((x) => (
          <Option key={x} label={t(`profile.${x}`)} on={scheme === x} onPress={() => chooseTheme(x)} />
        ))}
      </Sheet>
      {cropper.element}
    </ScrollView>
  );
}

const s = themed(() => StyleSheet.create({
  fill: { flex: 1, backgroundColor: colors.page },
  screen: { padding: space.lg, gap: space.md },
  header: { flexDirection: 'row', alignItems: 'center', gap: space.lg, backgroundColor: colors.brand, borderRadius: 28, padding: space.xl },
  avatar: { width: 72, height: 72, borderRadius: 36, borderWidth: 3, borderColor: colors.accent },
  camera: { position: 'absolute', right: -2, bottom: -2, width: 26, height: 26, borderRadius: 13, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: colors.page },
  cameraText: { fontSize: 16, fontWeight: '800', color: colors.onAccent, lineHeight: 18 },
  name: { ...type.title, fontSize: 24, color: colors.onBrand },
  contact: { fontSize: 14, color: colors.onBrand, opacity: 0.8 },
  signedOut: { gap: space.md, backgroundColor: colors.background, borderRadius: 28, padding: space.xl },
  heading: { ...type.heading, marginTop: space.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
}));
