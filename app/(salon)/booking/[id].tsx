import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Linking, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { cancelBooking } from '../../../src/api/booking';
import { calendarBooking, dayBookings, earlierVisits, moveBooking, setNoShow } from '../../../src/api/calendar';
import { getSalon } from '../../../src/api/salons';
import { Panel } from '../../../src/components/Panel';
import { ScreenHeader } from '../../../src/components/ScreenHeader';
import { Button, Photo } from '../../../src/components/ui';
import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { Pressable } from 'react-native';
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
import { dateParts, localDate, localDateLabel, localTime } from '../../../src/lib/time';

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
  // Only a visit whose time has come can be missed; a mark can always be taken back.
  const canMarkNoShow = confirmed && (!!b.noShow || Date.parse(b.startsAt) <= Date.now());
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
          <View style={s.who}>
            <Photo uri={b.clientPhotoUrl ?? null} name={b.clientName || '?'} style={s.avatar} />
            <View style={{ flex: 1 }}>
              <Text style={s.client} numberOfLines={1}>{b.clientName}</Text>
              {b.clientPhone ? <Text style={s.phone}>{b.clientPhone}</Text> : null}
            </View>
            {!confirmed ? <Text style={s.cancelled}>{t('bookings.cancelled')}</Text> : b.noShow ? <Text style={s.cancelled}>{t('calendar.noShow')}</Text> : null}
          </View>
          <Text style={s.clock}>{localTime(b.startsAt)}</Text>
          <Text style={s.date}>{`${t(`setup.weekday${dateParts(localDate(b.startsAt)).weekday}`)}, ${localDateLabel(b.startsAt)} · ${localTime(b.startsAt)}–${localTime(b.endsAt)}`}</Text>
          {confirmed && pastQ.data ? <VisitCard visit={pastQ.data.total + 1} /> : null}
        </View>

        {error ? <Text style={s.error}>{error}</Text> : null}

        {!moveDate ? (
          <>
            <View style={s.actions}>
              <Action icon={{ ios: 'phone.fill', android: 'call', web: 'call' }} label={t('calendar.callShort')} disabled={!b.clientPhone} onPress={() => Linking.openURL(`tel:${b.clientPhone}`)} />
              {confirmed ? <Action icon={{ ios: 'calendar.badge.clock', android: 'edit_calendar', web: 'edit_calendar' }} label={t('calendar.moveShort')} disabled={busy} onPress={() => { setError(null); setMoveDate(localDate(b.startsAt)); }} /> : null}
              {canMarkNoShow ? <Action danger={!b.noShow} icon={{ ios: 'person.fill.xmark', android: 'person_off', web: 'person_off' }} label={t(b.noShow ? 'calendar.noShowUndo' : 'calendar.noShowShort')} disabled={busy} onPress={() => run(() => setNoShow(id, !b.noShow))} /> : null}
              {confirmed ? <Action danger icon={{ ios: 'xmark', android: 'close', web: 'close' }} label={t('calendar.cancelShort')} disabled={busy} onPress={askCancel} /> : null}
            </View>

            <Panel title={t('booking.servicesLabel')}>
              {(b.lines ?? []).map((l, i) => (
                <View key={`${l.name}-${i}`} style={s.line}>
                  <Text style={[type.body, { flex: 1 }]}>{l.name}</Text>
                  <Text style={type.strong}>{formatKm(l.price)}</Text>
                </View>
              ))}
              {b.total != null ? (
                <View style={[s.line, s.totalRow]}>
                  <Text style={type.heading}>{t('calendar.totalLabel')}</Text>
                  <Text style={s.total}>{formatKm(b.total)}</Text>
                </View>
              ) : null}
            </Panel>

            <Panel>
              <View style={s.line}>
                <Text style={type.muted}>{t('booking.staff')}</Text>
                <View style={s.person}>
                  <Photo uri={salon.staff.find((m) => m.id === b.staffId)?.photoUrl ?? null} name={staffName(b.staffId)} style={s.face} />
                  <Text style={s.value}>{staffName(b.staffId)}</Text>
                </View>
              </View>
              <View style={s.line}>
                <Text style={type.muted}>{t('calendar.bookedVia')}</Text>
                <Text style={s.value}>{t(b.source === 'app' ? 'calendar.sourceApp' : 'calendar.sourceManual')}</Text>
              </View>
            </Panel>

            {b.note ? (
              <View style={s.note}>
                <Text style={s.noteTitle}>{t('calendar.clientNote')}</Text>
                <Text style={s.noteText}>{b.note}</Text>
              </View>
            ) : null}
            {b.photos?.length ? (
              <Panel title={t('booking.photos')}>
                <BookingPhotos paths={b.photos} />
              </Panel>
            ) : null}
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

// A round action under the card: call, move, cancel.
function Action({ icon, label, onPress, disabled, danger }: { icon: SymbolViewProps['name']; label: string; onPress: () => void; disabled?: boolean; danger?: boolean }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={disabled} onPress={onPress} style={[s.action, disabled && { opacity: 0.4 }]}>
      <View style={[s.actionIcon, danger && s.actionDanger]}>
        <SymbolView name={icon} size={22} tintColor={danger ? colors.danger : colors.primary} />
      </View>
      <Text style={[s.actionLabel, danger && { color: colors.danger }]}>{label}</Text>
    </Pressable>
  );
}

const s = themed(() => StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.page },
  content: { padding: space.lg, gap: space.md },
  failed: { ...type.body, padding: space.lg },
  when: { backgroundColor: colors.brand, borderRadius: 28, padding: space.xl },
  clock: { fontFamily: fonts.display, fontSize: 56, lineHeight: 64, color: colors.onBrand },
  date: { fontSize: 15, color: colors.onBrand, opacity: 0.8 },
  who: { flexDirection: 'row', alignItems: 'center', gap: space.md, marginBottom: space.md },
  avatar: { width: 52, height: 52, borderRadius: 26 },
  client: { fontSize: 22, fontWeight: '800', color: colors.onBrand },
  phone: { fontSize: 15, color: colors.onBrand, opacity: 0.8 },
  cancelled: { overflow: 'hidden', backgroundColor: colors.danger, color: '#fff', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 4, fontWeight: '800' },
  actions: { flexDirection: 'row', justifyContent: 'space-around', backgroundColor: colors.background, borderRadius: 24, paddingVertical: space.md },
  action: { alignItems: 'center', gap: 6, minWidth: 84 },
  actionIcon: { width: 52, height: 52, borderRadius: 26, backgroundColor: colors.tint, alignItems: 'center', justifyContent: 'center' },
  actionDanger: { backgroundColor: 'rgba(179, 38, 30, 0.12)' },
  actionLabel: { fontSize: 13, fontWeight: '700', color: colors.primary },
  totalRow: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border, paddingTop: space.md, alignItems: 'center' },
  total: { fontFamily: fonts.display, fontSize: 24, color: colors.text },
  person: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  face: { width: 30, height: 30, borderRadius: 15 },
  line: { flexDirection: 'row', justifyContent: 'space-between', gap: space.lg },
  value: { ...type.strong, flex: 1, textAlign: 'right' },
  note: { backgroundColor: colors.accent, borderRadius: 18, padding: space.lg, gap: space.xs },
  noteTitle: { fontSize: 14, fontWeight: '800', color: colors.onAccent },
  noteText: { fontSize: 16, color: colors.onAccent },
  week: { marginHorizontal: -space.lg },
  error: { ...type.strong, color: colors.danger },
}));
