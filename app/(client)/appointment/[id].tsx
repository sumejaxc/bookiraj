import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { myBookings } from '../../../src/api/booking';
import { ScreenHeader } from '../../../src/components/ScreenHeader';
import { Button } from '../../../src/components/ui';
import { useSession } from '../../../src/features/auth/useSession';
import { addToCalendar, call, directions, useBookingActions } from '../../../src/features/booking/actions';
import { ReviewForm } from '../../../src/features/booking/ReviewForm';
import { WhoAndWhere } from '../../../src/features/booking/VisitParts';
import { formatKm } from '../../../src/lib/format';
import { colors, fonts, radius, space, themed, type } from '../../../src/lib/theme';
import { BookingPhotos } from '../../../src/features/booking/Photos';
import { dateParts, localDate, localDateLabel, localTime } from '../../../src/lib/time';

// One of the client's appointments: when, with whom, where and what it costs.
export default function Appointment() {
  const { t } = useTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { session } = useSession();
  const uid = session?.user.id;
  const q = useQuery({ queryKey: ['my-bookings', uid], queryFn: myBookings, enabled: !!uid });
  const actions = useBookingActions();

  const header = <ScreenHeader title={t('bookings.details')} background={colors.page} onBack={() => (router.canGoBack() ? router.back() : router.replace('/bookings'))} />;
  const b = q.data?.find((x) => x.id === id);
  if (!b) {
    return (
      <View style={s.screen}>
        {header}
        {q.isError ? <Text style={s.failed}>{t('setup.loadFailed')}</Text> : null}
      </View>
    );
  }

  const now = Date.now();
  const past = Date.parse(b.startsAt) < now;
  const cancelled = b.status === 'cancelled';
  const lines = b.lines ?? [];
  // What the services cost apart, against what was agreed.
  const saved = lines.reduce((sum, l) => sum + l.price, 0) - (b.total ?? 0);
  const weekday = t(`booking.weekdayShort${dateParts(localDate(b.startsAt)).weekday}`);

  return (
    <View style={s.screen}>
      {header}
      <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" contentContainerStyle={[s.content, { paddingBottom: insets.bottom + space.xl }]}>
        <View style={[s.when, (past || cancelled) && s.whenQuiet]}>
          {cancelled ? <Text style={s.tag}>{t('bookings.cancelled')}</Text> : null}
          <Text style={s.clock}>{localTime(b.startsAt)}</Text>
          <Text style={s.date}>{`${weekday}, ${localDateLabel(b.startsAt)}`}</Text>
          {b.endsAt ? <Text style={s.date}>{t('booking.until', { time: localTime(b.endsAt) })}</Text> : null}
        </View>

        <View style={s.receipt}>
          <WhoAndWhere
            booking={b}
            onWorker={b.staffActive === false ? undefined : () => router.push({ pathname: '/staff/[id]', params: { id: b.staffId, salonId: b.salonId } })}
            onSalon={() => router.push({ pathname: '/salon/[id]', params: { id: b.salonId } })}
          />
          <View style={s.pair}>
            <View style={s.half}><Button label={t('bookings.directions')} variant="soft" onPress={() => directions(b)} /></View>
            {b.salonPhone ? <View style={s.half}><Button label={t('bookings.callShort')} variant="soft" onPress={() => call(b.salonPhone!)} /></View> : null}
          </View>
        </View>

        <View style={s.receipt}>
          {b.packageName ? <Text style={s.pack}>{b.packageName}</Text> : null}
          {lines.map((l, i) => (
            <View key={i} style={s.line}>
              <Text style={[type.body, { flex: 1 }]}>{l.name}</Text>
              <Text style={type.body}>{formatKm(l.price)}</Text>
            </View>
          ))}
          {saved > 0.004 ? (
            <View style={s.line}>
              <Text style={[type.strong, { flex: 1 }]}>{t('bookings.packageDiscount')}</Text>
              <Text style={type.strong}>{`−${formatKm(saved)}`}</Text>
            </View>
          ) : null}
          <View style={s.totalRow}>
            <View style={{ flex: 1 }}>
              <Text style={type.strong}>{t('booking.totalLabel')}</Text>
              <Text style={type.muted}>{t('bookings.payAtSalon')}</Text>
            </View>
            {b.total != null ? <Text style={s.total}>{formatKm(b.total)}</Text> : null}
          </View>
        </View>

        {b.note ? (
          <View style={s.note}>
            <Text style={s.noteTitle}>{t('booking.yourNote')}</Text>
            <Text style={s.noteText}>{b.note}</Text>
          </View>
        ) : null}
        {b.photos?.length ? <BookingPhotos paths={b.photos} /> : null}

        {!cancelled && !past ? (
          <>
            {b.canCancel ? <Button label={t('bookings.changeTime')} onPress={() => router.push({ pathname: '/move/[id]', params: { id: b.id } })} /> : null}
            <Button label={t('bookings.addToCalendar')} variant="soft" onPress={() => addToCalendar(b)} />
          </>
        ) : null}
        {actions.error ? <Text style={s.error}>{actions.error}</Text> : null}
        {!cancelled && !past ? (
          b.canCancel ? (
            <Button label={t('bookings.cancel')} variant="danger" onPress={() => actions.askCancel(b)} />
          ) : (
            <Text style={type.muted}>{b.salonPhone ? t('bookings.callSalon', { phone: b.salonPhone }) : t('bookings.callSalonNoPhone')}</Text>
          )
        ) : null}
        {!cancelled && !b.reviewed && Date.parse(b.endsAt ?? b.startsAt) <= now ? (
          <ReviewForm bookingId={b.id} staffName={b.staffName} onDone={actions.refresh} />
        ) : null}
        {past || cancelled ? <Button label={t('bookings.bookAgain')} onPress={() => actions.bookAgain(b)} /> : null}
      </ScrollView>
    </View>
  );
}

const s = themed(() => StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.page },
  content: { padding: space.lg, gap: space.md },
  failed: { ...type.body, padding: space.lg },
  when: { backgroundColor: colors.brand, borderRadius: 28, padding: space.xl },
  whenQuiet: { opacity: 0.75 },
  tag: { alignSelf: 'flex-start', overflow: 'hidden', backgroundColor: colors.accent, color: colors.onAccent, borderRadius: radius.sm, paddingHorizontal: space.md, paddingVertical: 4, fontWeight: '800' },
  clock: { fontFamily: fonts.display, fontSize: 60, lineHeight: 68, color: colors.onBrand },
  date: { fontSize: 16, color: colors.onBrand, opacity: 0.85 },
  pair: { flexDirection: 'row', gap: space.sm, marginTop: space.sm },
  half: { flex: 1 },
  receipt: { backgroundColor: colors.background, borderRadius: radius.lg, padding: space.lg, gap: space.sm },
  pack: { ...type.heading, color: colors.primary },
  line: { flexDirection: 'row', gap: space.md },
  totalRow: { flexDirection: 'row', alignItems: 'center', borderTopWidth: 1, borderTopColor: colors.border, paddingTop: space.md, marginTop: space.sm },
  total: { fontFamily: fonts.display, fontSize: 30, color: colors.text },
  note: { backgroundColor: colors.accent, borderRadius: 18, padding: space.lg, gap: space.xs },
  noteTitle: { fontSize: 14, fontWeight: '800', color: colors.onAccent },
  noteText: { fontSize: 16, color: colors.onAccent },
  error: { ...type.strong, color: colors.danger },
}));
