import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Linking, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';

import { cancelBooking, myBookings, type MyBooking } from '../../../src/api/booking';
import { useSession } from '../../../src/features/auth/useSession';
import { rpcErrorKey } from '../../../src/lib/errors';
import { useTabSpace } from '../../../src/lib/tabSpace';
import { EmptyState } from '../../../src/components/EmptyState';
import { Button } from '../../../src/components/ui';
import { BookingRow, NextBooking } from '../../../src/features/booking/BookingCard';
import { ReviewForm } from '../../../src/features/booking/ReviewForm';
import { colors, radius, space, type, themed } from '../../../src/lib/theme';

export default function Bookings() {
  const { t } = useTranslation();
  const router = useRouter();
  const queryClient = useQueryClient();
  const tabSpace = useTabSpace();
  const { session } = useSession();
  const uid = session?.user.id;
  const q = useQuery({ queryKey: ['my-bookings', uid], queryFn: myBookings, enabled: !!uid });
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<'upcoming' | 'past' | null>(null);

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

  // Upcoming, unless there is nothing coming.
  const shown = tab ?? (upcoming.length || !past.length ? 'upcoming' : 'past');
  const next = upcoming.find((b) => b.status === 'confirmed');

  const actions = (b: MyBooking) =>
    b.status !== 'confirmed' ? null : b.canCancel ? (
      <Button label={t('bookings.cancel')} variant="soft" onPress={() => askCancel(b)} />
    ) : b.salonPhone ? (
      <Pressable accessibilityRole="button" onPress={() => Linking.openURL(`tel:${b.salonPhone}`)}>
        <Text style={s.call}>{t('bookings.callSalon', { phone: b.salonPhone })}</Text>
      </Pressable>
    ) : (
      <Text style={type.muted}>{t('bookings.callSalonNoPhone')}</Text>
    );

  if (q.data && all.length === 0) {
    return (
      <EmptyState title={t('bookings.empty')} body={t('bookings.emptyBody')}>
        <Button label={t('bookings.find')} onPress={() => router.push('/')} />
      </EmptyState>
    );
  }

  return (
    <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag"
      style={s.fill}
      contentContainerStyle={[s.screen, { paddingBottom: space.lg + tabSpace }]}
      refreshControl={<RefreshControl refreshing={q.isRefetching} onRefresh={() => { q.refetch(); }} />}
    >
      <View style={s.switch}>
        {(['upcoming', 'past'] as const).map((key) => (
          <Pressable
            key={key}
            accessibilityRole="tab"
            accessibilityState={{ selected: shown === key }}
            style={[s.side, shown === key && s.sideOn]}
            onPress={() => setTab(key)}
          >
            <Text style={[type.strong, shown !== key && { color: colors.textMuted }]}>{t(`bookings.${key}`)}</Text>
          </Pressable>
        ))}
      </View>

      {error ? <Text style={s.error}>{error}</Text> : null}
      {q.isError ? <Text style={s.error}>{t('setup.loadFailed')}</Text> : null}

      {shown === 'upcoming' ? (
        <>
          {next ? <NextBooking booking={next}>{actions(next)}</NextBooking> : null}
          {upcoming.filter((b) => b !== next).map((b) => (
            <BookingRow key={b.id} booking={b}>{actions(b)}</BookingRow>
          ))}
          {q.data && !upcoming.length ? (
            <View style={s.none}>
              <Text style={s.noneText}>{t('bookings.noUpcoming')}</Text>
              <Button label={t('bookings.find')} onPress={() => router.push('/')} />
            </View>
          ) : null}
        </>
      ) : (
        <>
          {past.map((b) => (
            <BookingRow key={b.id} booking={b} past>
              {b.status === 'confirmed' && !b.reviewed && Date.parse(b.endsAt ?? b.startsAt) <= now ? (
                <ReviewForm bookingId={b.id} staffName={b.staffName} onDone={() => queryClient.invalidateQueries({ queryKey: ['my-bookings'] })} />
              ) : null}
              <Button label={t('bookings.bookAgain')} onPress={() => bookAgain(b)} />
            </BookingRow>
          ))}
          {q.data && !past.length ? <Text style={s.noneText}>{t('bookings.noPast')}</Text> : null}
        </>
      )}
    </ScrollView>
  );
}

const s = themed(() => StyleSheet.create({
  fill: { flex: 1, backgroundColor: colors.page },
  screen: { padding: space.lg, gap: space.md, flexGrow: 1 },
  switch: { flexDirection: 'row', backgroundColor: colors.background, borderRadius: radius.pill, padding: 4 },
  side: { flex: 1, minHeight: 40, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  sideOn: { backgroundColor: colors.surface },
  call: { ...type.strong, color: colors.primary, textAlign: 'center', paddingVertical: space.sm },
  none: { gap: space.md, paddingTop: space.xl },
  noneText: { ...type.body, color: colors.textMuted, textAlign: 'center', paddingTop: space.lg },
  error: { ...type.strong, color: colors.danger },
}));
