import { useQueries, useQuery } from '@tanstack/react-query';
import { useFocusEffect, useRouter, type Href } from 'expo-router';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { dayBookings, workingHours } from '../../src/api/calendar';
import { dayTimeOff } from '../../src/api/timeOff';
import { getSalon } from '../../src/api/salons';
import { Button, TINTS } from '../../src/components/ui';
import { DayView, WeekStrip, type DayColumn } from '../../src/features/calendar/DayView';
import { useMode } from '../../src/features/mode/useMode';
import { useSalonRole } from '../../src/features/setup/useSalonRole';
import { useTabSpace } from '../../src/lib/tabSpace';
import { colors, radius, space, themed, type } from '../../src/lib/theme';
import { dateParts, shiftDate, todayLocal } from '../../src/lib/time';

// The salon's calendar: one day with a column per hairdresser (seen by all staff),
// or three days for a single hairdresser.
export default function Calendar() {
  const { t } = useTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const tabSpace = useTabSpace();
  const { salonId } = useMode();
  const { ownStaffId } = useSalonRole();
  const [date, setDate] = useState(() => todayLocal());
  const [view, setView] = useState<'day' | 'three'>('day');
  const [picked, setPicked] = useState<string | null>(null);

  const salonQ = useQuery({ queryKey: ['salon', salonId], queryFn: () => getSalon(salonId!), enabled: !!salonId });
  const staff = salonQ.data?.staff ?? [];
  // For three days: the hairdresser chosen, else the signed-in one, else the first.
  const who = staff.find((m) => m.id === picked) ?? staff.find((m) => m.id === ownStaffId) ?? staff[0];
  const dates = view === 'day' ? [date] : [date, shiftDate(date, 1), shiftDate(date, 2)];

  const dayQs = useQueries({
    queries: dates.map((d) => ({ queryKey: ['calendar', salonId, d], queryFn: () => dayBookings(salonId!, d), enabled: !!salonId, refetchInterval: 60_000 })),
  });
  const offQs = useQueries({
    queries: dates.map((d) => ({ queryKey: ['calendar-off', salonId, d], queryFn: () => dayTimeOff(salonId!, d), enabled: !!salonId, refetchInterval: 60_000 })),
  });
  const hoursQ = useQuery({ queryKey: ['calendar-hours', salonId], queryFn: () => workingHours(salonId!), enabled: !!salonId });

  useFocusEffect(
    useCallback(() => {
      if (!salonId) return;
      salonQ.refetch();
      dayQs.forEach((q) => q.refetch());
      offQs.forEach((q) => q.refetch());
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [salonId, date, view]),
  );

  const nonce = () => String(Date.now());
  const colorOf = (id: string) => TINTS[Math.max(0, staff.findIndex((m) => m.id === id)) % TINTS.length];
  const columns: DayColumn[] =
    view === 'day'
      ? staff.map((m) => ({ id: `${m.id}|${date}`, staffId: m.id, date, title: m.name, face: { photoUrl: m.photoUrl ?? null, name: m.name }, color: colorOf(m.id) }))
      : who
        ? dates.map((d) => ({ id: `${who.id}|${d}`, staffId: who.id, date: d, title: `${t(`booking.weekdayShort${dateParts(d).weekday}`)} ${Number(d.slice(8, 10))}.`, color: colorOf(who.id) }))
        : [];
  const all = dayQs.flatMap((q) => q.data ?? []);
  const bookings = view === 'three' && who ? all.filter((b) => b.staffId === who.id) : all;
  const timeOff = offQs.flatMap((q) => q.data ?? []);
  const failed = salonQ.isError || dayQs.some((q) => q.isError);

  const choice = (label: string, on: boolean, onPress: () => void) => (
    <Pressable key={label} accessibilityRole="button" accessibilityState={{ selected: on }} style={[s.pill, on && s.pillOn]} onPress={onPress}>
      <Text style={[s.pillText, on && s.pillTextOn]} numberOfLines={1}>{label}</Text>
    </Pressable>
  );

  return (
    <View style={[s.screen, { paddingTop: insets.top }]}>
      {view === 'day' ? <WeekStrip date={date} onChange={setDate} /> : null}
      <View style={s.controls}>
        {choice(t('calendar.viewDay'), view === 'day', () => setView('day'))}
        {choice(t('calendar.viewThree'), view === 'three', () => setView('three'))}
        {view === 'three' ? (
          <>
            <View style={{ flex: 1 }} />
            {date !== todayLocal() ? choice(t('calendar.today'), false, () => setDate(todayLocal())) : null}
            <Pressable accessibilityRole="button" accessibilityLabel={t('calendar.prevDay')} style={s.arrow} onPress={() => setDate(shiftDate(date, -3))}>
              <Text style={s.arrowText}>‹</Text>
            </Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel={t('calendar.nextDay')} style={s.arrow} onPress={() => setDate(shiftDate(date, 3))}>
              <Text style={s.arrowText}>›</Text>
            </Pressable>
          </>
        ) : null}
      </View>
      {view === 'three' && staff.length > 1 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.whoRow} contentContainerStyle={s.whoContent}>
          {staff.map((m) => choice(m.name, m.id === who?.id, () => setPicked(m.id)))}
        </ScrollView>
      ) : null}
      {failed ? <Text style={s.error}>{t('setup.loadFailed')}</Text> : null}
      {salonQ.data && staff.length === 0 ? (
        <View style={s.empty}>
          <Text style={s.emptyText}>{t('calendar.noStaff')}</Text>
          <Button label={t('setup.addStaff')} onPress={() => router.push('/(salon)/team' as Href)} />
        </View>
      ) : (
        <View style={s.day}>
          <DayView
            bookings={bookings}
            columns={columns}
            bottomSpace={tabSpace + 96}
            timeOff={timeOff}
            working={hoursQ.data}
            onPressOff={(staffId) => router.push(`/(salon)/team/worker?id=${staffId}` as Href)}
            onPressEmpty={(staffId, time, d) => router.push({ pathname: '/(salon)/booking/new', params: { date: d, time, staffId, at: nonce() } })}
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
  screen: { flex: 1, backgroundColor: colors.background, gap: space.sm },
  day: { flex: 1 },
  controls: { flexDirection: 'row', gap: space.sm, paddingHorizontal: space.lg },
  arrow: { width: 36, height: 34, alignItems: 'center', justifyContent: 'center' },
  arrowText: { fontSize: 26, lineHeight: 28, color: colors.primary, fontWeight: '600' },
  whoRow: { flexGrow: 0 },
  whoContent: { gap: space.sm, paddingHorizontal: space.lg },
  pill: { minHeight: 34, paddingHorizontal: space.lg, borderRadius: radius.pill, backgroundColor: colors.surface, justifyContent: 'center' },
  pillOn: { backgroundColor: colors.brand },
  pillText: { fontWeight: '700', color: colors.text },
  pillTextOn: { color: colors.onBrand },
  empty: { padding: space.xl, gap: space.md },
  emptyText: { ...type.body, textAlign: 'center' },
  error: { ...type.strong, color: colors.danger, paddingHorizontal: space.lg },
  add: { position: 'absolute', right: space.lg, minHeight: 52, paddingHorizontal: space.xl, borderRadius: radius.pill, backgroundColor: colors.accent, justifyContent: 'center', boxShadow: '0 8px 20px rgba(33, 26, 41, 0.28)' },
  addText: { fontSize: 16, fontWeight: '800', color: colors.onAccent },
}));
