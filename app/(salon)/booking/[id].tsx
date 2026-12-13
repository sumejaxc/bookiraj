import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { cancelBooking } from '../../../src/api/booking';
import { calendarBooking, dayBookings, moveBooking } from '../../../src/api/calendar';
import { getSalon } from '../../../src/api/salons';
import { SlotGrid } from '../../../src/features/booking/SlotGridView';
import { toSlotRows } from '../../../src/features/booking/slotGrid';
import { WeekStrip } from '../../../src/features/calendar/DayView';
import { DAY_END, DAY_START, STEP_MINUTES, moveSlots } from '../../../src/features/calendar/layoutDay';
import { useMode } from '../../../src/features/mode/useMode';
import { rpcErrorKey } from '../../../src/lib/errors';
import { colors } from '../../../src/lib/theme';
import { localDate, localDateLabel, localTime } from '../../../src/lib/time';

// `at` is a per-open nonce so each open starts fresh even on a still-mounted hidden tab.
type Params = { id: string; at?: string };

export default function BookingDetail() {
  const params = useLocalSearchParams<Params>();
  return <Detail key={`${params.id}|${params.at}`} id={params.id} />;
}

function Detail({ id }: { id: string }) {
  const { t } = useTranslation();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { salonId } = useMode();
  const bookingQ = useQuery({ queryKey: ['calendar-booking', id], queryFn: () => calendarBooking(id), enabled: !!id });
  const salonQ = useQuery({ queryKey: ['salon', salonId], queryFn: () => getSalon(salonId!), enabled: !!salonId });

  const [moveDate, setMoveDate] = useState<string | null>(null);
  const [target, setTarget] = useState<{ staffId: string; startsAt: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const dayQ = useQuery({
    queryKey: ['calendar', salonId, moveDate],
    queryFn: () => dayBookings(salonId!, moveDate!),
    enabled: !!salonId && !!moveDate,
  });

  const b = bookingQ.data;
  const salon = salonQ.data;
  if (bookingQ.isError || salonQ.isError) {
    return <View style={s.screen}><Text style={s.error}>{t('setup.loadFailed')}</Text></View>;
  }
  if (!b || !salon) return <View style={s.screen} />;

  const staffName = (sid: string) => salon.staff.find((m) => m.id === sid)?.name ?? '';
  // Same services, so only hairdressers who do all of them.
  const eligible = salon.staff.filter((m) => b.serviceIds.every((sv) => m.serviceIds.includes(sv)));
  const rows = moveDate && dayQ.data
    ? toSlotRows(moveSlots(b, dayQ.data, eligible.map((m) => m.id), moveDate, DAY_START, DAY_END, STEP_MINUTES), eligible.map((m) => m.id))
    : [];

  function done() {
    queryClient.invalidateQueries({ queryKey: ['calendar'] });
    queryClient.invalidateQueries({ queryKey: ['calendar-booking', id] });
    router.navigate('/(salon)/calendar');
  }

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await action();
      done();
    } catch (e) {
      const k = rpcErrorKey(e);
      setError(t(`errors.${k}`));
      if (k === 'slot_taken') {
        setTarget(null);
        dayQ.refetch();
      }
    } finally {
      setBusy(false);
    }
  }

  function askCancel() {
    Alert.alert(t('bookings.cancelTitle'), undefined, [
      { text: t('bookings.cancelNo'), style: 'cancel' },
      { text: t('bookings.cancelYes'), style: 'destructive', onPress: () => run(() => cancelBooking(id)) },
    ]);
  }

  const confirmed = b.status === 'confirmed';

  return (
    <ScrollView contentContainerStyle={s.screen}>
      <Text style={s.title}>{b.clientName}</Text>
      <Text style={s.text}>{`${t('calendar.phone')}: ${b.clientPhone}`}</Text>
      <Text style={s.text}>{`${t('booking.staff')}: ${staffName(b.staffId)}`}</Text>
      <Text style={s.text}>{`${t('booking.servicesLabel')}: ${b.services.join(', ')}`}</Text>
      <Text style={s.text}>{`${t('booking.when')}: ${localDateLabel(b.startsAt)} ${localTime(b.startsAt)}–${localTime(b.endsAt)}`}</Text>
      <Text style={s.muted}>{t(b.source === 'app' ? 'calendar.sourceApp' : 'calendar.sourceManual')}</Text>
      {!confirmed ? <Text style={s.error}>{t('bookings.cancelled')}</Text> : null}
      {error ? <Text style={s.error}>{error}</Text> : null}

      {confirmed && !moveDate ? (
        <>
          <Pressable style={s.button} disabled={busy} onPress={() => { setError(null); setMoveDate(localDate(b.startsAt)); }}>
            <Text style={s.buttonText}>{t('calendar.move')}</Text>
          </Pressable>
          <Pressable style={[s.danger, busy && s.disabled]} disabled={busy} onPress={askCancel}>
            <Text style={s.buttonText}>{t('calendar.cancel')}</Text>
          </Pressable>
        </>
      ) : null}

      {confirmed && moveDate ? (
        <>
          <Text style={s.heading}>{t('calendar.moveTitle')}</Text>
          <Text style={s.muted}>{t('calendar.moveHint')}</Text>
          <WeekStrip date={moveDate} onChange={(d) => { setTarget(null); setMoveDate(d); }} />
          {target ? (
            <Pressable style={[s.button, busy && s.disabled]} disabled={busy} onPress={() => run(() => moveBooking(id, target.staffId, target.startsAt))}>
              <Text style={s.buttonText}>
                {t('calendar.moveTo', { when: `${localDateLabel(target.startsAt)} ${localTime(target.startsAt)}`, name: staffName(target.staffId) })}
              </Text>
            </Pressable>
          ) : null}
          {dayQ.isError ? (
            <Text style={s.error}>{t('errors.unknown')}</Text>
          ) : dayQ.data && rows.length === 0 ? (
            <Text style={s.text}>{t('booking.noTimes')}</Text>
          ) : (
            <SlotGrid rows={rows} staff={eligible} onPick={(staffId, startsAt) => { setError(null); setTarget({ staffId, startsAt }); }} />
          )}
          <Pressable onPress={() => { setTarget(null); setMoveDate(null); }}>
            <Text style={s.link}>{t('booking.back')}</Text>
          </Pressable>
        </>
      ) : null}

      <Pressable onPress={() => router.navigate('/(salon)/calendar')}>
        <Text style={s.link}>{t('calendar.backToCalendar')}</Text>
      </Pressable>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  screen: { padding: 16, gap: 10, backgroundColor: colors.background, flexGrow: 1 },
  title: { fontSize: 22, fontWeight: '700', color: colors.text },
  heading: { fontSize: 18, fontWeight: '600', color: colors.text, marginTop: 4 },
  text: { color: colors.text },
  muted: { color: colors.textMuted },
  error: { color: colors.danger, fontWeight: '600' },
  link: { color: colors.primary, fontWeight: '600', paddingVertical: 8 },
  button: { backgroundColor: colors.primary, borderRadius: 8, padding: 14, alignItems: 'center' },
  danger: { backgroundColor: colors.danger, borderRadius: 8, padding: 14, alignItems: 'center' },
  buttonText: { color: '#fff', fontWeight: '600' },
  disabled: { opacity: 0.5 },
});
