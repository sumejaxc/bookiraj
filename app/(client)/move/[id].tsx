import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { getAvailableSlots, getFreeDays, moveMyBooking, myBookings, type MyBooking } from '../../../src/api/booking';
import { getSalon } from '../../../src/api/salons';
import { ScreenHeader } from '../../../src/components/ScreenHeader';
import { Button } from '../../../src/components/ui';
import { useSession } from '../../../src/features/auth/useSession';
import { BookingCalendar } from '../../../src/features/booking/BookingCalendar';
import { toSlotRows } from '../../../src/features/booking/slotGrid';
import { SlotGrid } from '../../../src/features/booking/SlotGridView';
import { rpcErrorKey } from '../../../src/lib/errors';
import { colors, space, themed, type } from '../../../src/lib/theme';
import { localDateLabel, localTime, nextDates, todayLocal } from '../../../src/lib/time';

// Another time for an appointment already made: same salon, worker, services and price.
export default function Move() {
  const { t } = useTranslation();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const uid = useSession().session?.user.id;
  const q = useQuery({ queryKey: ['my-bookings', uid], queryFn: myBookings, enabled: !!uid });
  const booking = q.data?.find((b) => b.id === id);
  const back = () => (router.canGoBack() ? router.back() : router.replace('/bookings'));

  return (
    <View style={s.screen}>
      <ScreenHeader title={t('bookings.changeTime')} background={colors.page} onBack={back} />
      {booking ? <Picker key={booking.id} booking={booking} onDone={back} /> : null}
    </View>
  );
}

function Picker({ booking: b, onDone }: { booking: MyBooking; onDone: () => void }) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const [date, setDate] = useState<string | null>(null);
  const [startsAt, setStartsAt] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const salonQ = useQuery({ queryKey: ['salon', b.salonId], queryFn: () => getSalon(b.salonId) });
  const days = nextDates(todayLocal(), salonQ.data?.bookingHorizonDays ?? 30);
  const what = { salonId: b.salonId, serviceIds: b.serviceIds, staffId: b.staffId };
  const freeQ = useQuery({
    queryKey: ['free-days', b.salonId, b.serviceIds, b.staffId, days[0], days.length],
    queryFn: () => getFreeDays({ ...what, from: days[0], days: days.length }),
    enabled: !!salonQ.data,
  });
  const free = freeQ.data && new Map(freeQ.data.map((d) => [d.day, d.free]));
  const day = date ?? days.find((d) => (free?.get(d) ?? 0) > 0) ?? null;
  const slotsQ = useQuery({
    queryKey: ['move-slots', b.id, day],
    queryFn: () => getAvailableSlots({ ...what, date: day!, moving: b.id }),
    enabled: !!day,
  });
  const staff = [{ id: b.staffId, name: b.staffName, photoUrl: b.staffPhotoUrl ?? null }];
  const rows = toSlotRows((slotsQ.data ?? []).filter((x) => Date.parse(x.startsAt) !== Date.parse(b.startsAt)), [b.staffId]);

  async function move() {
    setBusy(true);
    setError(null);
    try {
      await moveMyBooking(b.id, startsAt!);
      await queryClient.invalidateQueries({ queryKey: ['my-bookings'] });
      queryClient.invalidateQueries({ queryKey: ['free-days', b.salonId] });
      onDone();
    } catch (e) {
      setError(t(`errors.${rpcErrorKey(e)}`));
      setStartsAt(null);
      setBusy(false);
      slotsQ.refetch();
    }
  }

  return (
    <>
      <ScrollView contentContainerStyle={s.page}>
        <Text style={type.muted}>{t('move.now', { when: `${localDateLabel(b.startsAt)} ${localTime(b.startsAt)}`, name: b.staffName })}</Text>
        {error ? <Text style={s.error}>{error}</Text> : null}
        <BookingCalendar days={days} free={free} selected={day} onPick={(d) => { setDate(d); setStartsAt(null); }} />
        {slotsQ.data && rows.length === 0 ? <Text style={type.body}>{t('booking.noTimes')}</Text> : null}
        <SlotGrid rows={rows} staff={staff} onPick={(_staffId, at) => setStartsAt(at)} />
      </ScrollView>
      {startsAt ? (
        <View style={[s.actions, { paddingBottom: insets.bottom + space.md }]}>
          <Button label={t('move.confirm', { when: `${localDateLabel(startsAt)} ${localTime(startsAt)}` })} disabled={busy} onPress={move} />
        </View>
      ) : null}
    </>
  );
}

const s = themed(() => StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.page },
  page: { padding: space.lg, gap: space.md },
  actions: { padding: space.lg, backgroundColor: colors.background },
  error: { ...type.strong, color: colors.danger },
}));
