import { useQuery } from '@tanstack/react-query';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { dayBookings } from '../../src/api/calendar';
import { getSalon } from '../../src/api/salons';
import { DayView, WeekStrip } from '../../src/features/calendar/DayView';
import { useMode } from '../../src/features/mode/useMode';
import { colors } from '../../src/lib/theme';
import { todayLocal } from '../../src/lib/time';

// The salon's shared day: one column per active hairdresser, seen by all staff.
export default function Calendar() {
  const { t } = useTranslation();
  const router = useRouter();
  const { salonId } = useMode();
  const [date, setDate] = useState(() => todayLocal());

  const salonQ = useQuery({ queryKey: ['salon', salonId], queryFn: () => getSalon(salonId!), enabled: !!salonId });
  const dayQ = useQuery({
    queryKey: ['calendar', salonId, date],
    queryFn: () => dayBookings(salonId!, date),
    enabled: !!salonId,
    refetchInterval: 60_000,
  });

  const { refetch: refetchSalon } = salonQ;
  const { refetch: refetchDay } = dayQ;
  useFocusEffect(
    useCallback(() => {
      if (!salonId) return;
      refetchSalon();
      refetchDay();
    }, [salonId, refetchSalon, refetchDay]),
  );

  const nonce = () => String(Date.now());
  const staff = salonQ.data?.staff ?? [];

  return (
    <View style={s.screen}>
      <WeekStrip date={date} onChange={setDate} />
      <Pressable
        style={s.button}
        onPress={() => router.push({ pathname: '/(salon)/booking/new', params: { date, at: nonce() } })}
      >
        <Text style={s.buttonText}>{t('calendar.newBooking')}</Text>
      </Pressable>
      {salonQ.isError || dayQ.isError ? <Text style={s.error}>{t('setup.loadFailed')}</Text> : null}
      {salonQ.data && staff.length === 0 ? <Text style={s.text}>{t('calendar.noStaff')}</Text> : null}
      <DayView
        bookings={dayQ.data ?? []}
        staff={staff}
        onPressEmpty={(staffId, time) =>
          router.push({ pathname: '/(salon)/booking/new', params: { date, time, staffId, at: nonce() } })
        }
        onPressBooking={(id) => router.push({ pathname: '/(salon)/booking/[id]', params: { id, at: nonce() } })}
      />
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, padding: 12, gap: 10, backgroundColor: colors.background },
  text: { color: colors.text },
  error: { color: colors.danger, fontWeight: '600' },
  button: { backgroundColor: colors.primary, borderRadius: 8, padding: 10, alignItems: 'center' },
  buttonText: { color: '#fff', fontWeight: '600' },
});
