import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';

import { myBookings, myWaitlist, type MyBooking } from '../../../src/api/booking';
import { useSession } from '../../../src/features/auth/useSession';
import { useTabSpace } from '../../../src/lib/tabSpace';
import { EmptyState } from '../../../src/components/EmptyState';
import { Button } from '../../../src/components/ui';
import { useBookingActions } from '../../../src/features/booking/actions';
import { BookingRow, NextBooking } from '../../../src/features/booking/BookingCard';
import { ReviewForm } from '../../../src/features/booking/ReviewForm';
import { WaitingCard } from '../../../src/features/booking/Waiting';
import { localDate, todayLocal } from '../../../src/lib/time';
import { colors, radius, space, type, themed } from '../../../src/lib/theme';

export default function Bookings() {
  const { t } = useTranslation();
  const router = useRouter();
  const queryClient = useQueryClient();
  const tabSpace = useTabSpace();
  const { session } = useSession();
  const uid = session?.user.id;
  const q = useQuery({ queryKey: ['my-bookings', uid], queryFn: myBookings, enabled: !!uid });
  const { error, open, askCancel, bookAgain } = useBookingActions();
  const [tab, setTab] = useState<'upcoming' | 'past' | 'cancelled' | null>(null);
  const waitQ = useQuery({ queryKey: ['waitlist', uid], queryFn: myWaitlist, enabled: !!uid });
  const waiting = (waitQ.data ?? []).filter((w) => w.day >= todayLocal());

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
  // Cancelled ones sit on their own, newest first, out of the way of the rest.
  const cancelled = all.filter((b) => b.status === 'cancelled').reverse();
  const kept = all.filter((b) => b.status !== 'cancelled');
  const upcoming = kept.filter((b) => Date.parse(b.startsAt) >= now);
  const past = kept.filter((b) => Date.parse(b.startsAt) < now).reverse();

  // Upcoming, unless there is nothing coming.
  const shown = tab ?? (upcoming.length || !past.length ? 'upcoming' : 'past');
  const next = upcoming[0];
  const counts = { upcoming: upcoming.length, past: past.length, cancelled: cancelled.length };
  // The rows under a month heading, in the order they came.
  const byMonth = <T extends MyBooking>(rows: T[], render: (b: T) => React.ReactNode) => {
    const out: React.ReactNode[] = [];
    let last = '';
    for (const b of rows) {
      const day = localDate(b.startsAt);
      const key = day.slice(0, 7);
      if (key !== last) {
        last = key;
        out.push(<Text key={`m${key}`} style={s.month}>{`${t(`search.month${Number(day.slice(5, 7))}`)} ${day.slice(0, 4)}`}</Text>);
      }
      out.push(render(b));
    }
    return out;
  };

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

  if (q.data && all.length === 0 && waiting.length === 0) {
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
        {(['upcoming', 'past', 'cancelled'] as const).map((key) => (
          <Pressable
            key={key}
            accessibilityRole="tab"
            accessibilityState={{ selected: shown === key }}
            style={[s.side, shown === key && s.sideOn]}
            onPress={() => setTab(key)}
          >
            <Text style={[type.strong, shown !== key && { color: colors.textMuted }]}>{`${t(key === 'cancelled' ? 'bookings.cancelledTab' : `bookings.${key}`)}${q.data ? ` (${counts[key]})` : ''}`}</Text>
          </Pressable>
        ))}
      </View>

      {error ? <Text style={s.error}>{error}</Text> : null}
      {q.isError ? <Text style={s.error}>{t('setup.loadFailed')}</Text> : null}

      {shown === 'cancelled' ? (
        <>
          {byMonth(cancelled, (b) => (
            <BookingRow key={b.id} booking={b} past onPress={() => open(b)}>
              <Button label={t('bookings.bookAgain')} variant="soft" onPress={() => bookAgain(b)} />
            </BookingRow>
          ))}
          {q.data && !cancelled.length ? <Text style={s.noneText}>{t('bookings.noCancelled')}</Text> : null}
        </>
      ) : shown === 'upcoming' ? (
        <>
          {waiting.map((w) => <WaitingCard key={w.id} entry={w} />)}
          {next ? <NextBooking booking={next} onPress={() => open(next)}>{actions(next)}</NextBooking> : null}
          {byMonth(upcoming.filter((b) => b !== next), (b) => (
            <BookingRow key={b.id} booking={b} onPress={() => open(b)}>{actions(b)}</BookingRow>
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
          {byMonth(past, (b) => (
            <BookingRow key={b.id} booking={b} past onPress={() => open(b)}>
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
  month: { ...type.strong, color: colors.textMuted, marginTop: space.md, marginBottom: -space.xs },
  call: { ...type.strong, color: colors.primary, textAlign: 'center', paddingVertical: space.sm },
  none: { gap: space.md, paddingTop: space.xl },
  noneText: { ...type.body, color: colors.textMuted, textAlign: 'center', paddingTop: space.lg },
  error: { ...type.strong, color: colors.danger },
}));
