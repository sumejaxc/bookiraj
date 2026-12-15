import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { MyBooking } from '../../api/booking';
import { formatKm } from '../../lib/format';
import { colors, fonts, radius, space, themed, type } from '../../lib/theme';
import { dateParts, localDate, localDateLabel, localTime, shiftDate, todayLocal } from '../../lib/time';
import { WhoAndWhere } from './VisitParts';

type Props = { booking: MyBooking; onPress: () => void; children?: React.ReactNode };

// "Today", "Tomorrow", "In 3 days"; further off, the date says enough.
function useSoon(startsAt: string) {
  const { t } = useTranslation();
  const day = localDate(startsAt);
  const today = todayLocal();
  if (day === today) return t('bookings.today');
  if (day === shiftDate(today, 1)) return t('bookings.tomorrow');
  // 2 to 6 take the same form of "days" in Bosnian.
  for (let n = 2; n <= 6; n++) if (day === shiftDate(today, n)) return t('bookings.inDays', { days: n });
  return null;
}

// The next appointment, as the ticket seen when booking it.
export function NextBooking({ booking: b, onPress, children }: Props) {
  const { t } = useTranslation();
  const soon = useSoon(b.startsAt);
  const weekday = t(`booking.weekdayShort${dateParts(localDate(b.startsAt)).weekday}`);
  return (
    <View style={s.ticket}>
      <Pressable accessibilityRole="button" accessibilityLabel={`${t('bookings.details')}: ${b.salonName}`} onPress={onPress}>
      <View style={s.top}>
        {soon ? <Text style={s.soon}>{soon}</Text> : null}
        <Text style={s.clock}>{localTime(b.startsAt)}</Text>
        <Text style={s.date}>{`${weekday}, ${localDateLabel(b.startsAt)}`}</Text>
      </View>
      <View style={s.tear}>
        <View style={[s.notch, { left: -11 }]} />
        <View style={s.dashes}>
          {Array.from({ length: 22 }, (_, i) => <View key={i} style={s.dash} />)}
        </View>
        <View style={[s.notch, { right: -11 }]} />
      </View>
      </Pressable>
      <View style={s.body}>
        <Pressable onPress={onPress} style={s.info}>
          <WhoAndWhere booking={b} onSalon={onPress} />
          <View style={s.line}>
            <Text style={[type.body, { flex: 1 }]}>{b.services.join(', ')}</Text>
            {b.total != null ? <Text style={s.price}>{formatKm(b.total)}</Text> : null}
          </View>
          {b.note ? <Text style={s.note}>{`${t('booking.yourNote')}: ${b.note}`}</Text> : null}
          <Text style={s.more}>{t('bookings.seeDetails')}</Text>
        </Pressable>
        {children}
      </View>
    </View>
  );
}

// Every other appointment: the date as a block, then what and with whom.
export function BookingRow({ booking: b, past, onPress, children }: Props & { past?: boolean }) {
  const { t } = useTranslation();
  const cancelled = b.status === 'cancelled';
  const day = localDate(b.startsAt);
  const quiet = past || cancelled;
  return (
    <View style={s.row}>
      <Pressable accessibilityRole="button" accessibilityLabel={`${t('bookings.details')}: ${b.salonName}`} style={s.head} onPress={onPress}>
        <View style={[s.block, quiet && s.blockQuiet]}>
          <Text style={[s.blockDay, quiet && s.quietText]}>{Number(day.slice(8))}</Text>
          <Text style={[s.blockMonth, quiet && s.quietText]}>{t(`search.month${Number(day.slice(5, 7))}`).slice(0, 3)}</Text>
        </View>
        <View style={s.what}>
          <Text style={type.heading}>{b.salonName}</Text>
          <Text style={type.strong}>{`${localTime(b.startsAt)}, ${b.staffName}`}</Text>
          <Text style={type.muted}>{b.services.join(', ')}</Text>
          {cancelled ? <Text style={s.cancelled}>{t('bookings.cancelled')}</Text> : null}
        </View>
        {b.total != null ? <Text style={[s.price, cancelled && s.struck]}>{formatKm(b.total)}</Text> : null}
      </Pressable>
      {b.note ? <Text style={s.note}>{`${t('booking.yourNote')}: ${b.note}`}</Text> : null}
      {children}
    </View>
  );
}

const s = themed(() => StyleSheet.create({
  ticket: { borderRadius: 28, boxShadow: '0 10px 28px rgba(33, 26, 41, 0.16)' },
  top: { backgroundColor: colors.brand, borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: space.xl, paddingBottom: space.lg },
  soon: { alignSelf: 'flex-start', overflow: 'hidden', backgroundColor: colors.accent, color: colors.onAccent, borderRadius: radius.sm, paddingHorizontal: space.md, paddingVertical: 4, fontWeight: '800', marginBottom: space.sm },
  clock: { fontFamily: fonts.display, fontSize: 60, lineHeight: 68, color: colors.onBrand },
  date: { fontSize: 16, color: colors.onBrand, opacity: 0.8 },
  tear: { height: 22, backgroundColor: colors.background, justifyContent: 'center' },
  notch: { position: 'absolute', width: 22, height: 22, borderRadius: 11, backgroundColor: colors.page },
  dashes: { flexDirection: 'row', justifyContent: 'space-between', marginHorizontal: space.xl },
  dash: { width: 7, height: 2, borderRadius: 1, backgroundColor: colors.border },
  body: { backgroundColor: colors.background, borderBottomLeftRadius: 28, borderBottomRightRadius: 28, paddingHorizontal: space.xl, paddingBottom: space.xl, paddingTop: space.sm, gap: space.sm },
  line: { flexDirection: 'row', justifyContent: 'space-between', gap: space.md },
  info: { gap: space.sm },
  price: type.strong,
  struck: { textDecorationLine: 'line-through', color: colors.textMuted },
  more: { ...type.strong, fontSize: 14, color: colors.primary },
  note: type.muted,
  row: { backgroundColor: colors.background, borderRadius: radius.lg, padding: space.lg, gap: space.md },
  head: { flexDirection: 'row', gap: space.lg },
  block: { width: 62, height: 68, borderRadius: radius.md, backgroundColor: colors.brand, alignItems: 'center', justifyContent: 'center' },
  blockQuiet: { backgroundColor: colors.surface },
  blockDay: { fontFamily: fonts.display, fontSize: 28, lineHeight: 32, color: colors.onBrand },
  blockMonth: { fontSize: 13, fontWeight: '700', color: colors.onBrand },
  quietText: { color: colors.textMuted },
  what: { flex: 1, gap: 2 },
  cancelled: { ...type.strong, fontSize: 14, color: colors.danger },
}));
