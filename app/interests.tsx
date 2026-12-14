import { useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { saveInterests } from '../src/api/auth';
import { CategoryTiles } from '../src/components/CategoryTiles';
import { LogoMark } from '../src/components/Logo';
import { Button } from '../src/components/ui';
import { peekAfterSignIn } from '../src/features/auth/afterSignIn';
import { onboardingKey, useOnboarding } from '../src/features/auth/useProfilePhone';
import { useSession } from '../src/features/auth/useSession';
import { useLocation } from '../src/features/location/useLocation';
import type { Category } from '../src/lib/categories';
import { colors, space, type, themed } from '../src/lib/theme';

// Shown once after the first sign-in, and again from Profile to change the choice.
export default function Interests() {
  const { t } = useTranslation();
  const { edit } = useLocalSearchParams<{ edit?: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const { session } = useSession();
  const userId = session?.user.id ?? null;
  const { interests } = useOnboarding(userId);
  const location = useLocation();
  const [picked, setPicked] = useState<string[] | null>(null);
  const [askLocation, setAskLocation] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const selected = picked ?? interests ?? [];

  const leave = () => (edit && router.canGoBack() ? router.back() : router.replace(peekAfterSignIn() ?? '/'));

  const toggle = (c: Category) =>
    setPicked(selected.includes(c) ? selected.filter((x) => x !== c) : [...selected, c]);

  async function save(values: string[]) {
    if (!userId) return;
    setBusy(true);
    setError(null);
    try {
      await saveInterests(userId, values);
      queryClient.setQueryData(onboardingKey(userId), (old: object | undefined) => ({ phone: '', ...old, interests: values }));
      if (!edit && !location.point) setAskLocation(true);
      else leave();
    } catch {
      setError(t('errors.unknown'));
    } finally {
      setBusy(false);
    }
  }

  const frame = [s.page, { paddingTop: insets.top + space.xl, paddingBottom: insets.bottom + space.lg }];

  if (askLocation) {
    return (
      <View style={[frame, s.center]}>
        <LogoMark size={80} />
        <Text style={[type.title, s.middle]}>{t('location.title')}</Text>
        <Text style={[type.body, s.middle]}>{t('location.body')}</Text>
        <View style={s.actions}>
          <Button label={t('location.allow')} onPress={async () => { await location.ask(); leave(); }} />
          <Button label={t('location.later')} variant="soft" onPress={leave} />
        </View>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" contentContainerStyle={frame}>
        <Text style={type.title}>{t('interests.title')}</Text>
        <Text style={[type.body, { color: colors.textMuted }]}>{t('interests.body')}</Text>
        <CategoryTiles selected={selected} onToggle={toggle} />
        {error ? <Text style={s.error}>{error}</Text> : null}
      </ScrollView>
      <View style={[s.bar, { paddingBottom: insets.bottom + space.md }]}>
        <Button label={edit ? t('location.later') : t('interests.skip')} variant="soft" disabled={busy} onPress={() => (edit ? leave() : save([]))} />
        <Button label={t('interests.save')} disabled={busy || selected.length === 0} onPress={() => save(selected)} style={{ flex: 1 }} />
      </View>
    </View>
  );
}

const s = themed(() => StyleSheet.create({
  page: { paddingHorizontal: space.xl, gap: space.lg, backgroundColor: colors.background },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  middle: { textAlign: 'center' },
  actions: { alignSelf: 'stretch', gap: space.sm },
  bar: { flexDirection: 'row', gap: space.sm, paddingHorizontal: space.xl, paddingTop: space.md, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  error: { color: colors.danger },
}));
