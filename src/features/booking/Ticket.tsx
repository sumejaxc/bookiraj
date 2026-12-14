import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Photo } from '../../components/ui';
import { formatKm } from '../../lib/format';
import { colors, fonts, radius, space, type, themed } from '../../lib/theme';
import { dateParts, localDate, localDateLabel, localTime } from '../../lib/time';

type Props = {
  salon: { name: string; address: string | null; city: string | null; coverPhotoUrl: string | null };
  staff: { name: string; photoUrl: string | null };
  services: { id: string; name: string; price: number }[];
  packageName?: string;
  // Package prices that applied to services picked one by one.
  deals?: { name: string; saving: number }[];
  startsAt: string;
  minutes: number;
  total: number;
  onChangeTime?: () => void;
  // The colour behind the card, which shows through the notches.
  backdrop: string;
};

// The booking as a salon's appointment card: when on top, a tear line, then what.
export function Ticket({ salon, staff, services, packageName, deals = [], startsAt, minutes, total, onChangeTime, backdrop }: Props) {
  const { t } = useTranslation();
  const day = `${t(`booking.weekdayShort${dateParts(localDate(startsAt)).weekday}`)}, ${localDateLabel(startsAt)}`;
  const until = localTime(new Date(Date.parse(startsAt) + minutes * 60000).toISOString());

  return (
    <View style={s.card}>
      <View style={s.top}>
        <View style={s.salon}>
          <Photo uri={salon.coverPhotoUrl} name={salon.name} style={s.cover} />
          <View style={{ flex: 1 }}>
            <Text style={s.salonName} numberOfLines={1}>{salon.name}</Text>
            <Text style={s.address} numberOfLines={1}>{[salon.address, salon.city].filter(Boolean).join(', ')}</Text>
          </View>
        </View>
        <View style={s.when}>
          <Text style={s.clock}>{localTime(startsAt)}</Text>
          <Text style={s.until}>{t('booking.until', { time: until })}</Text>
        </View>
        <View style={s.dayRow}>
          <Text style={s.day}>{day}</Text>
          {onChangeTime ? (
            <Pressable accessibilityRole="button" onPress={onChangeTime} style={s.change} hitSlop={8}>
              <Text style={s.changeText}>{t('booking.changeTime')}</Text>
            </Pressable>
          ) : null}
        </View>
      </View>

      <View style={s.tear}>
        <View style={[s.notch, { left: -12, backgroundColor: backdrop }]} />
        <View style={s.dashes}>
          {Array.from({ length: 22 }, (_, i) => <View key={i} style={s.dash} />)}
        </View>
        <View style={[s.notch, { right: -12, backgroundColor: backdrop }]} />
      </View>

      <View style={s.body}>
        <View style={s.who}>
          <Photo uri={staff.photoUrl} name={staff.name} style={s.avatar} />
          <View>
            <Text style={type.muted}>{t('booking.staff')}</Text>
            <Text style={type.strong}>{staff.name}</Text>
          </View>
        </View>
        {packageName ? <Text style={s.pack}>{packageName}</Text> : null}
        {services.map((x) => (
          <View key={x.id} style={s.line}>
            <Text style={[type.body, { flex: 1 }]}>{x.name}</Text>
            {/* A package has one price, not one per service. */}
            {!packageName && services.length > 1 ? <Text style={type.body}>{formatKm(x.price)}</Text> : null}
          </View>
        ))}
        {deals.map((d) => (
          <View key={d.name} style={s.line}>
            <Text style={[type.strong, { flex: 1 }]}>{d.name}</Text>
            <Text style={type.strong}>{`−${formatKm(d.saving)}`}</Text>
          </View>
        ))}
        <View style={s.totalRow}>
          <View style={{ flex: 1 }}>
            <Text style={type.strong}>{t('booking.totalLabel')}</Text>
            <Text style={type.muted}>{t('salons.minutes', { count: minutes })}</Text>
          </View>
          <Text style={s.total}>{formatKm(total)}</Text>
        </View>
      </View>
    </View>
  );
}

const s = themed(() => StyleSheet.create({
  card: { borderRadius: 28, boxShadow: '0 10px 28px rgba(33, 26, 41, 0.14)' },
  top: { backgroundColor: colors.brand, borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: space.xl, gap: space.md },
  salon: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  cover: { width: 48, height: 48, borderRadius: radius.md },
  salonName: { ...type.strong, fontSize: 17, color: colors.onBrand },
  address: { fontSize: 13, color: colors.onBrand, opacity: 0.75 },
  when: { flexDirection: 'row', alignItems: 'baseline', gap: space.md, marginTop: space.sm },
  clock: { fontFamily: fonts.display, fontSize: 68, lineHeight: 76, color: colors.onBrand },
  until: { fontSize: 16, color: colors.onBrand, opacity: 0.75 },
  dayRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: space.sm },
  day: { overflow: 'hidden', backgroundColor: colors.accent, borderRadius: radius.sm, paddingHorizontal: space.md, paddingVertical: 6, fontWeight: '800', color: colors.onAccent },
  change: { borderWidth: 1, borderColor: 'rgba(255,255,255,0.45)', borderRadius: radius.pill, paddingHorizontal: space.md, minHeight: 34, justifyContent: 'center' },
  changeText: { color: colors.onBrand, fontWeight: '700', fontSize: 13 },
  tear: { height: 24, backgroundColor: colors.background, justifyContent: 'center' },
  notch: { position: 'absolute', width: 24, height: 24, borderRadius: 12 },
  dashes: { flexDirection: 'row', justifyContent: 'space-between', marginHorizontal: space.xl },
  dash: { width: 7, height: 2, borderRadius: 1, backgroundColor: colors.border },
  body: { backgroundColor: colors.background, borderBottomLeftRadius: 28, borderBottomRightRadius: 28, paddingHorizontal: space.xl, paddingBottom: space.xl, paddingTop: space.sm, gap: space.sm },
  who: { flexDirection: 'row', alignItems: 'center', gap: space.md, marginBottom: space.sm },
  avatar: { width: 46, height: 46, borderRadius: 23 },
  pack: { ...type.heading, color: colors.primary },
  line: { flexDirection: 'row', gap: space.md },
  totalRow: { flexDirection: 'row', alignItems: 'center', borderTopWidth: 1, borderTopColor: colors.border, paddingTop: space.md, marginTop: space.sm },
  total: { fontFamily: fonts.display, fontSize: 28, color: colors.text },
}));
