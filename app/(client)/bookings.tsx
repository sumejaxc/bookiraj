import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, RefreshControl, ScrollView, StyleSheet, Text } from 'react-native';

import { cancelBooking, myBookings, type MyBooking } from '../../src/api/booking';
import { useSession } from '../../src/features/auth/useSession';
import { rpcErrorKey } from '../../src/lib/errors';
import { useTabSpace } from '../../src/lib/tabSpace';
import { EmptyState } from '../../src/components/EmptyState';
import { Button } from '../../src/components/ui';
import { BookingCard } from '../../src/features/booking/BookingCard';
import { ReviewForm } from '../../src/features/booking/ReviewForm';
import { colors, space, type } from '../../src/lib/theme';

export default function Bookings() {
  const { t } = useTranslation();
  const router = useRouter();
  const queryClient = useQueryClient();
  const tabSpace = useTabSpace();
  const { session } = useSession();
  const uid = session?.user.id;
  const q = useQuery({ queryKey: ['my-bookings', uid], queryFn: myBookings, enabled: !!uid });
  const [error, setError] = useState<string | null>(null);

  if (!uid) {
    return (
      <EmptyState title={t('bookings.signedOutTitle')} body={t('profile.signInPrompt')}>
        <Button label={t('auth.signIn')} onPress={() => router.push('/(auth)/sign-in')} />
        <Button label={t('bookings.find')} variant="soft" onPress={() => router.push('/')} />
      </EmptyState>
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
    <BookingCard key={b.id} booking={b}>
      {!isPast && b.status === 'confirmed' ? (
        b.canCancel ? (
          <Button label={t('bookings.cancel')} variant="soft" onPress={() => askCancel(b)} />
        ) : (
          <Text style={s.muted}>
            {b.salonPhone ? t('bookings.callSalon', { phone: b.salonPhone }) : t('bookings.callSalonNoPhone')}
          </Text>
        )
      ) : null}
      {isPast && b.status === 'confirmed' && !b.reviewed ? (
        <ReviewForm bookingId={b.id} onDone={() => queryClient.invalidateQueries({ queryKey: ['my-bookings'] })} />
      ) : null}
      {isPast ? <Button label={t('bookings.bookAgain')} onPress={() => bookAgain(b)} /> : null}
    </BookingCard>
  );

  if (q.data && all.length === 0) {
    return (
      <EmptyState title={t('bookings.empty')} body={t('bookings.emptyBody')}>
        <Button label={t('bookings.find')} onPress={() => router.push('/')} />
      </EmptyState>
    );
  }

  return (
    <ScrollView
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={[s.screen, { paddingBottom: space.lg + tabSpace }]}
      refreshControl={<RefreshControl refreshing={q.isRefetching} onRefresh={() => { q.refetch(); }} />}
    >
      {error ? <Text style={s.error}>{error}</Text> : null}
      {q.isError ? <Text style={s.error}>{t('setup.loadFailed')}</Text> : null}
      {upcoming.length > 0 ? <Text style={s.heading}>{t('bookings.upcoming')}</Text> : null}
      {upcoming.map((b) => card(b, false))}
      {past.length > 0 ? <Text style={s.heading}>{t('bookings.past')}</Text> : null}
      {past.map((b) => card(b, true))}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  screen: { padding: space.lg, gap: space.md, flexGrow: 1 },
  heading: { ...type.heading, marginTop: space.sm },
  muted: type.muted,
  error: { ...type.strong, color: colors.danger },
});
