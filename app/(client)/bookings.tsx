import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';

import { cancelBooking, myBookings, type MyBooking } from '../../src/api/booking';
import { useSession } from '../../src/features/auth/useSession';
import { rpcErrorKey } from '../../src/lib/errors';
import { colors } from '../../src/lib/theme';
import { localDateLabel, localTime } from '../../src/lib/time';

export default function Bookings() {
  const { t } = useTranslation();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { session } = useSession();
  const uid = session?.user.id;
  const q = useQuery({ queryKey: ['my-bookings', uid], queryFn: myBookings, enabled: !!uid });
  const [error, setError] = useState<string | null>(null);

  if (!uid) {
    return (
      <View style={s.screen}>
        <Text style={s.text}>{t('profile.signInPrompt')}</Text>
        <Link href="/(auth)/sign-in" style={s.link}>
          {t('auth.signIn')}
        </Link>
      </View>
    );
  }

  const now = Date.now();
  const all = q.data ?? [];
  const upcoming = all.filter((b) => Date.parse(b.startsAt) >= now);
  const past = all.filter((b) => Date.parse(b.startsAt) < now).reverse();

  function askCancel(b: MyBooking) {
    Alert.alert(t('bookings.cancelTitle'), undefined, [
      { text: t('bookings.cancelNo'), style: 'cancel' },
      {
        text: t('bookings.cancelYes'),
        style: 'destructive',
        onPress: async () => {
          setError(null);
          try {
            await cancelBooking(b.id);
          } catch (e) {
            setError(t(`errors.${rpcErrorKey(e)}`));
          }
          queryClient.invalidateQueries({ queryKey: ['my-bookings'] });
        },
      },
    ]);
  }

  function bookAgain(b: MyBooking) {
    router.push({
      pathname: '/book/[salonId]',
      params: { salonId: b.salonId, serviceIds: b.serviceIds.join(','), staffId: b.staffId, at: String(Date.now()) },
    });
  }

  const card = (b: MyBooking, isPast: boolean) => (
    <View key={b.id} style={s.card}>
      <Text style={s.bold}>{b.salonName}</Text>
      <Text style={s.text}>{`${localDateLabel(b.startsAt)} ${localTime(b.startsAt)} · ${b.staffName}`}</Text>
      <Text style={s.text}>{b.services.join(', ')}</Text>
      {b.status === 'cancelled' ? <Text style={s.muted}>{t('bookings.cancelled')}</Text> : null}
      {!isPast && b.status === 'confirmed' ? (
        b.canCancel ? (
          <Pressable style={s.danger} onPress={() => askCancel(b)}>
            <Text style={s.buttonText}>{t('bookings.cancel')}</Text>
          </Pressable>
        ) : (
          <Text style={s.muted}>
            {b.salonPhone ? t('bookings.callSalon', { phone: b.salonPhone }) : t('bookings.callSalonNoPhone')}
          </Text>
        )
      ) : null}
      {isPast ? (
        <Pressable style={s.button} onPress={() => bookAgain(b)}>
          <Text style={s.buttonText}>{t('bookings.bookAgain')}</Text>
        </Pressable>
      ) : null}
    </View>
  );

  return (
    <ScrollView
      contentContainerStyle={s.screen}
      refreshControl={<RefreshControl refreshing={q.isRefetching} onRefresh={() => { q.refetch(); }} />}
    >
      {error ? <Text style={s.error}>{error}</Text> : null}
      {q.isError ? <Text style={s.error}>{t('setup.loadFailed')}</Text> : null}
      {q.data && all.length === 0 ? <Text style={s.text}>{t('bookings.empty')}</Text> : null}
      {upcoming.length > 0 ? <Text style={s.heading}>{t('bookings.upcoming')}</Text> : null}
      {upcoming.map((b) => card(b, false))}
      {past.length > 0 ? <Text style={s.heading}>{t('bookings.past')}</Text> : null}
      {past.map((b) => card(b, true))}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  screen: { padding: 16, gap: 10, backgroundColor: colors.background, flexGrow: 1 },
  heading: { fontSize: 18, fontWeight: '600', color: colors.text, marginTop: 4 },
  text: { color: colors.text },
  muted: { color: colors.textMuted },
  bold: { color: colors.text, fontWeight: '600' },
  error: { color: colors.danger, fontWeight: '600' },
  link: { color: colors.primary, fontWeight: '600' },
  card: { borderWidth: 1, borderColor: colors.border, borderRadius: 8, padding: 12, gap: 4 },
  button: { backgroundColor: colors.primary, borderRadius: 8, padding: 10, alignItems: 'center', marginTop: 4 },
  danger: { backgroundColor: colors.danger, borderRadius: 8, padding: 10, alignItems: 'center', marginTop: 4 },
  buttonText: { color: '#fff', fontWeight: '600' },
});
