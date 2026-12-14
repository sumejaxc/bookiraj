import { StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import type { MyBooking } from '../../api/booking';
import { Photo } from '../../components/ui';
import { colors, radius, space, type } from '../../lib/theme';
import { localDateLabel, localTime } from '../../lib/time';

export function BookingCard({ booking: b, children }: { booking: MyBooking; children?: React.ReactNode }) {
  const { t } = useTranslation();
  const cancelled = b.status === 'cancelled';
  return (
    <View style={[s.card, cancelled && s.faded]}>
      <View style={s.head}>
        <Photo uri={null} name={b.salonName} style={s.avatar} />
        <View style={{ flex: 1 }}>
          <Text style={type.heading}>{b.salonName}</Text>
          <Text style={type.muted}>{b.services.join(', ')}</Text>
        </View>
      </View>
      <View style={s.when}>
        <Text style={type.strong}>{`${localDateLabel(b.startsAt)} ${localTime(b.startsAt)} · ${b.staffName}`}</Text>
      </View>
      {cancelled ? <Text style={type.muted}>{t('bookings.cancelled')}</Text> : null}
      {children}
    </View>
  );
}

const s = StyleSheet.create({
  card: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.lg, padding: space.lg, gap: space.md },
  faded: { opacity: 0.6 },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  avatar: { width: 48, height: 48, borderRadius: radius.md },
  when: { backgroundColor: colors.surface, borderRadius: radius.sm, padding: space.md },
});
