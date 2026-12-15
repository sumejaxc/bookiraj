import { useQuery } from '@tanstack/react-query';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { dayBookings } from '../../src/api/calendar';
import { getSalon } from '../../src/api/salons';
import { Button } from '../../src/components/ui';
import { DayView, WeekStrip } from '../../src/features/calendar/DayView';
import { useMode } from '../../src/features/mode/useMode';
import { useTabSpace } from '../../src/lib/tabSpace';
import { colors, radius, space, themed, type } from '../../src/lib/theme';
import { todayLocal } from '../../src/lib/time';

// The salon's shared day: one column per active hairdresser, seen by all staff.
export default function Calendar() {
  const { t } = useTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const tabSpace = useTabSpace();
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
  const booked = (dayQ.data ?? []).filter((b) => b.status === 'confirmed');
  const fresh = booked.filter((b) => b.visit === 1).length;

  return (
    <View style={[s.screen, { paddingTop: insets.top + space.sm }]}>
      <View style={s.top}>
        <View style={{ flex: 1 }}>
          <Text style={type.title} numberOfLines={1}>{salonQ.data?.name ?? t('tabs.calendar')}</Text>
          {dayQ.data ? <Text style={type.muted}>{fresh ? t('calendar.countNew', { total: booked.length, fresh }) : t('calendar.count', { total: booked.length })}</Text> : null}
        </View>
      </View>
      <WeekStrip date={date} onChange={setDate} />
      {salonQ.isError || dayQ.isError ? <Text style={s.error}>{t('setup.loadFailed')}</Text> : null}
      {salonQ.data && staff.length === 0 ? (
        <View style={s.empty}>
          <Text style={s.emptyText}>{t('calendar.noStaff')}</Text>
          <Button label={t('setup.addStaff')} onPress={() => router.push('/(salon)/setup/staff')} />
        </View>
      ) : (
        <View style={s.day}>
          <DayView
            date={date}
            bookings={dayQ.data ?? []}
            staff={staff}
            bottomSpace={tabSpace + 72}
            onPressEmpty={(staffId, time) =>
              router.push({ pathname: '/(salon)/booking/new', params: { date, time, staffId, at: nonce() } })
            }
            onPressBooking={(id) => router.push({ pathname: '/(salon)/booking/[id]', params: { id, at: nonce() } })}
          />
        </View>
      )}
      <Pressable
        accessibilityRole="button"
        style={[s.add, { bottom: tabSpace + space.lg }]}
        onPress={() => router.push({ pathname: '/(salon)/booking/new', params: { date, at: nonce() } })}
      >
        <Text style={s.addText}>{`+ ${t('calendar.newBooking')}`}</Text>
      </Pressable>
    </View>
  );
}

const s = themed(() => StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.page, gap: space.md },
  top: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.lg },
  day: { flex: 1, backgroundColor: colors.background, borderTopLeftRadius: 28, borderTopRightRadius: 28, overflow: 'hidden', paddingTop: space.sm },
  empty: { padding: space.xl, gap: space.md },
  emptyText: { ...type.body, textAlign: 'center' },
  error: { ...type.strong, color: colors.danger, paddingHorizontal: space.lg },
  add: { position: 'absolute', right: space.lg, minHeight: 52, paddingHorizontal: space.xl, borderRadius: radius.pill, backgroundColor: colors.accent, justifyContent: 'center', boxShadow: '0 8px 20px rgba(33, 26, 41, 0.28)' },
  addText: { fontSize: 16, fontWeight: '800', color: colors.onAccent },
}));
