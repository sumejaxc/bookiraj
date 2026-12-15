import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Linking, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { cancelBooking } from '../../../src/api/booking';
import { calendarBooking, dayBookings, earlierVisits, moveBooking } from '../../../src/api/calendar';
import { getSalon } from '../../../src/api/salons';
import { Panel } from '../../../src/components/Panel';
import { ScreenHeader } from '../../../src/components/ScreenHeader';
import { Button } from '../../../src/components/ui';
import { SlotGrid } from '../../../src/features/booking/SlotGridView';
import { toSlotRows } from '../../../src/features/booking/slotGrid';
import { WeekStrip } from '../../../src/features/calendar/DayView';
import { VisitCard } from '../../../src/features/calendar/VisitCard';
import { DAY_END, DAY_START, STEP_MINUTES, moveSlots } from '../../../src/features/calendar/layoutDay';
import { useMode } from '../../../src/features/mode/useMode';
import { formatKm } from '../../../src/lib/format';
import { rpcErrorKey } from '../../../src/lib/errors';
import { colors, fonts, space, themed, type } from '../../../src/lib/theme';
import { BookingPhotos } from '../../../src/features/booking/Photos';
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
  const insets = useSafeAreaInsets();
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

  const pastQ = useQuery({
    queryKey: ['calendar', salonId, 'visits', id, bookingQ.data?.startsAt],
    queryFn: () => earlierVisits(salonId!, bookingQ.data!.clientId!, bookingQ.data!.startsAt),
    enabled: !!salonId && !!bookingQ.data?.clientId,
  });

  const leaveMove = () => {
    setTarget(null);
    setMoveDate(null);
  };
  // Back goes one step: out of choosing a new time, then to the calendar.
  const header = (
    <ScreenHeader title={t('calendar.details')} background={colors.page} onBack={() => (moveDate ? leaveMove() : router.navigate('/(salon)/calendar'))} />
  );

  const b = bookingQ.data;
  const salon = salonQ.data;
  const past = pastQ.data?.last ?? [];
  if (bookingQ.isError || salonQ.isError) {
    return <View style={s.screen}>{header}<Text style={s.failed}>{t('setup.loadFailed')}</Text></View>;
  }
  if (!b || !salon) return <View style={s.screen}>{header}</View>;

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
  const line = (label: string, value: string) => (
    <View style={s.line}>
      <Text style={type.muted}>{label}</Text>
      <Text style={s.value}>{value}</Text>
    </View>
  );

  return (
    <View style={s.screen}>
      {header}
      <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" contentContainerStyle={[s.content, { paddingBottom: insets.bottom + space.xl }]}>
        <View style={s.when}>
          <Text style={s.clock}>{localTime(b.startsAt)}</Text>
          <Text style={s.date}>{`${localDateLabel(b.startsAt)}, ${localTime(b.startsAt)}–${localTime(b.endsAt)}`}</Text>
          <Text style={s.client}>{b.clientName}</Text>
          {confirmed && pastQ.data ? <VisitCard visit={pastQ.data.total + 1} /> : null}
        </View>

        {!confirmed ? <Text style={s.error}>{t('bookings.cancelled')}</Text> : null}
        {error ? <Text style={s.error}>{error}</Text> : null}

        {!moveDate ? (
          <>
            <Panel>
              {line(t('calendar.phone'), b.clientPhone)}
              {b.clientPhone ? <Button label={t('calendar.call')} variant="soft" onPress={() => Linking.openURL(`tel:${b.clientPhone}`)} /> : null}
              {line(t('booking.staff'), staffName(b.staffId))}
              {line(t('booking.servicesLabel'), b.services.join(', '))}
              <Text style={type.muted}>{t(b.source === 'app' ? 'calendar.sourceApp' : 'calendar.sourceManual')}</Text>
            </Panel>
            {b.note ? (
              <View style={s.note}>
                <Text style={s.noteTitle}>{t('calendar.clientNote')}</Text>
                <Text style={s.noteText}>{b.note}</Text>
              </View>
            ) : null}
            {b.photos?.length ? <BookingPhotos paths={b.photos} /> : null}
            {past.length ? (
              <Panel>
                <Text style={type.heading}>{t('calendar.pastVisits')}</Text>
                {past.map((v) => (
                  <View key={v.startsAt} style={s.line}>
                    <View style={{ flex: 1 }}>
                      <Text style={type.strong}>{v.services.join(', ')}</Text>
                      <Text style={type.muted}>{`${localDateLabel(v.startsAt)}, ${v.staffName}`}</Text>
                    </View>
                    <Text style={type.strong}>{formatKm(v.price)}</Text>
                  </View>
                ))}
              </Panel>
            ) : null}
            {confirmed ? (
              <>
                <Button label={t('calendar.move')} disabled={busy} onPress={() => { setError(null); setMoveDate(localDate(b.startsAt)); }} />
                <Button label={t('calendar.cancel')} variant="danger" disabled={busy} onPress={askCancel} />
              </>
            ) : null}
          </>
        ) : null}

        {confirmed && moveDate ? (
          <>
            <Text style={type.heading}>{t('calendar.moveTitle')}</Text>
            <Text style={type.muted}>{t('calendar.moveHint')}</Text>
            <View style={s.week}>
              <WeekStrip date={moveDate} onChange={(d) => { setTarget(null); setMoveDate(d); }} />
            </View>
            {target ? (
              <Button
                label={t('calendar.moveTo', { when: `${localDateLabel(target.startsAt)} ${localTime(target.startsAt)}`, name: staffName(target.staffId) })}
                disabled={busy}
                onPress={() => run(() => moveBooking(id, target.staffId, target.startsAt))}
              />
            ) : null}
            <Panel>
              {dayQ.isError ? (
                <Text style={s.error}>{t('errors.unknown')}</Text>
              ) : dayQ.data && rows.length === 0 ? (
                <Text style={type.body}>{t('booking.noTimes')}</Text>
              ) : (
                <SlotGrid rows={rows} staff={eligible} onPick={(staffId, startsAt) => { setError(null); setTarget({ staffId, startsAt }); }} />
              )}
            </Panel>
          </>
        ) : null}
      </ScrollView>
    </View>
  );
}

const s = themed(() => StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.page },
  content: { padding: space.lg, gap: space.md },
  failed: { ...type.body, padding: space.lg },
  when: { backgroundColor: colors.brand, borderRadius: 28, padding: space.xl },
  clock: { fontFamily: fonts.display, fontSize: 56, lineHeight: 64, color: colors.onBrand },
  date: { fontSize: 15, color: colors.onBrand, opacity: 0.8 },
  client: { fontSize: 22, fontWeight: '800', color: colors.onBrand, marginTop: space.md },
  line: { flexDirection: 'row', justifyContent: 'space-between', gap: space.lg },
  value: { ...type.strong, flex: 1, textAlign: 'right' },
  note: { backgroundColor: colors.accent, borderRadius: 18, padding: space.lg, gap: space.xs },
  noteTitle: { fontSize: 14, fontWeight: '800', color: colors.onAccent },
  noteText: { fontSize: 16, color: colors.onAccent },
  week: { marginHorizontal: -space.lg },
  error: { ...type.strong, color: colors.danger },
}));
