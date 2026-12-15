import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';

import type { CalendarBooking } from '../../api/calendar';
import { Photo } from '../../components/ui';
import { colors, fonts, radius, space, themed, type } from '../../lib/theme';
import { dateParts, fromMinutes, localDate, localTime, shiftDate, toMinutes, todayLocal, weekOf } from '../../lib/time';
import { DAY_END, DAY_START, STEP_MINUTES, layoutDay } from './layoutDay';

const PX_PER_MINUTE = 1.3;
const COLUMN_WIDTH = 124;
const GUTTER = 50;
// Room above the first hour, so its label is not cut off.
const HEAD = 10;

type Props = {
  bookings: CalendarBooking[];
  staff: { id: string; name: string; photoUrl?: string | null }[];
  onPressEmpty: (staffId: string, time: string) => void;
  onPressBooking: (id: string) => void;
  // The day shown; on today a line marks the time now.
  date?: string;
  // Left free at the end, under floating things.
  bottomSpace?: number;
};

// One column per hairdresser. Tapping an empty place gives the hairdresser and
// the time snapped down to the step; tapping a block gives its booking.
export function DayView({ bookings, staff, onPressEmpty, onPressBooking, date, bottomSpace = 0 }: Props) {
  const { t } = useTranslation();
  const [now, setNow] = useState(() => new Date().toISOString());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date().toISOString()), 60_000);
    return () => clearInterval(timer);
  }, []);
  const screen = useWindowDimensions().width;
  // With few hairdressers the columns share the whole width.
  const width = Math.max(COLUMN_WIDTH, (screen - GUTTER - space.sm) / Math.max(1, staff.length));
  const startMin = toMinutes(DAY_START);
  const height = (toMinutes(DAY_END) - startMin) * PX_PER_MINUTE;
  const columns = layoutDay(bookings, staff.map((m) => m.id), DAY_START, DAY_END, PX_PER_MINUTE);
  const byId = new Map(bookings.map((b) => [b.id, b]));
  const hours = Array.from({ length: (toMinutes(DAY_END) - startMin) / 60 + 1 }, (_, i) => startMin + i * 60);
  const nowMin = date === localDate(now) ? toMinutes(localTime(now)) : null;
  const nowTop = nowMin !== null && nowMin >= startMin && nowMin <= toMinutes(DAY_END) ? (nowMin - startMin) * PX_PER_MINUTE : null;
  const lines = hours.map((m) => <View key={m} style={[s.line, { top: (m - startMin) * PX_PER_MINUTE }]} />);

  return (
    <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" contentContainerStyle={{ paddingBottom: bottomSpace }}>
      <View style={s.row}>
        <View style={{ width: GUTTER }}>
          <View style={s.headerCell} />
          <View style={{ height, marginTop: HEAD }}>
            {hours.map((m) => (
              <Text key={m} style={[s.hour, { top: (m - startMin) * PX_PER_MINUTE - 7 }]}>
                {fromMinutes(m)}
              </Text>
            ))}
          </View>
        </View>
        <ScrollView keyboardShouldPersistTaps="handled" horizontal>
          {columns.map((col, i) => {
            const member = staff[i];
            const labelled = new Set<string>();
            return (
              <View key={col.staffId} style={{ width }}>
                <View style={s.headerCell}>
                  <Photo uri={member.photoUrl ?? null} name={member.name} style={s.face} />
                  <Text style={s.header} numberOfLines={1}>{member.name}</Text>
                </View>
                <Pressable
                  accessibilityLabel={member.name}
                  style={[s.column, { height, marginTop: HEAD }]}
                  onPress={(e) => {
                    const m = Math.floor(e.nativeEvent.locationY / PX_PER_MINUTE / STEP_MINUTES) * STEP_MINUTES;
                    onPressEmpty(col.staffId, fromMinutes(startMin + m));
                  }}
                >
                  {lines}
                  {col.blocks.map((bl, j) => {
                    const b = byId.get(bl.bookingId)!;
                    const first = !labelled.has(b.id);
                    labelled.add(b.id);
                    return (
                      <Pressable
                        key={`${bl.bookingId}-${j}`}
                        accessibilityRole="button"
                        accessibilityLabel={first ? `${localTime(b.startsAt)} ${b.clientName}` : undefined}
                        style={[s.block, bl.kind === 'wait' ? s.wait : s.busy, b.source === 'app' && bl.kind !== 'wait' && s.fromApp, { top: bl.top, height: bl.height }]}
                        onPress={() => onPressBooking(b.id)}
                      >
                        {first && b.visit ? (
                          <Text style={[s.badge, b.visit === 1 ? s.badgeNew : s.badgeBack]}>
                            {b.visit === 1 ? t('calendar.newClient') : `${b.visit}×`}
                          </Text>
                        ) : null}
                        {first ? (
                          <Text style={[s.blockText, b.visit ? s.beside : null, bl.kind === 'wait' && s.waitText]} numberOfLines={Math.max(1, Math.floor(bl.height / 14))}>
                            {`${localTime(b.startsAt)} ${b.clientName}\n${b.services.join(', ')}`}
                          </Text>
                        ) : null}
                      </Pressable>
                    );
                  })}
                  {nowTop !== null ? (
                    <View pointerEvents="none" style={[s.now, { top: nowTop }]}>
                      {i === 0 ? <View style={s.nowDot} /> : null}
                    </View>
                  ) : null}
                </Pressable>
              </View>
            );
          })}
        </ScrollView>
      </View>
    </ScrollView>
  );
}

// The week of `date` to pick a day from, with arrows to the weeks around it.
export function WeekStrip({ date, onChange }: { date: string; onChange: (date: string) => void }) {
  const { t } = useTranslation();
  const today = todayLocal();
  const month = `${t(`search.month${Number(date.slice(5, 7))}`)} ${date.slice(0, 4)}`;
  const arrow = (days: number, label: string, glyph: string) => (
    <Pressable accessibilityRole="button" accessibilityLabel={label} style={s.arrow} onPress={() => onChange(shiftDate(date, days))}>
      <Text style={s.arrowText}>{glyph}</Text>
    </Pressable>
  );
  return (
    <View style={s.strip}>
      <View style={s.arrows}>
        <Text style={s.month}>{month}</Text>
        {date !== today ? (
          <Pressable accessibilityRole="button" style={s.todayPill} onPress={() => onChange(today)}>
            <Text style={s.today}>{t('calendar.today')}</Text>
          </Pressable>
        ) : null}
        {arrow(-7, t('calendar.prevWeek'), '‹')}
        {arrow(7, t('calendar.nextWeek'), '›')}
      </View>
      <View style={s.week}>
        {weekOf(date).map((d) => {
          const p = dateParts(d);
          const on = d === date;
          return (
            <Pressable key={d} accessibilityRole="button" accessibilityLabel={p.dayMonth} accessibilityState={{ selected: on }} style={[s.day, on && s.on]} onPress={() => onChange(d)}>
              <Text style={[s.weekday, on && s.onText]}>{t(`booking.weekdayShort${p.weekday}`)}</Text>
              <Text style={[s.number, on && s.onText]}>{Number(d.slice(8))}</Text>
              <View style={[s.dot, d === today && s.dotOn]} />
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const s = themed(() => StyleSheet.create({
  row: { flexDirection: 'row' },
  headerCell: { height: 58, alignItems: 'center', gap: 2 },
  face: { width: 34, height: 34, borderRadius: 17 },
  header: { ...type.strong, fontSize: 13 },
  hour: { position: 'absolute', left: 0, width: GUTTER - 8, textAlign: 'right', fontSize: 12, color: colors.textMuted },
  column: { borderLeftWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  line: { position: 'absolute', left: 0, right: 0, height: StyleSheet.hairlineWidth, backgroundColor: colors.border },
  block: { position: 'absolute', left: 3, right: 3, borderRadius: radius.sm, paddingHorizontal: 6, paddingTop: 3, overflow: 'hidden' },
  busy: { backgroundColor: colors.brand },
  // Booked by the client in the app: the amber of the logo's booked slot.
  fromApp: { borderLeftWidth: 4, borderLeftColor: colors.accent },
  wait: { backgroundColor: colors.tint },
  blockText: { color: colors.onBrand, fontSize: 12, fontWeight: '700' },
  waitText: { color: colors.text },
  beside: { paddingRight: 34 },
  badge: { position: 'absolute', top: 3, right: 3, overflow: 'hidden', borderRadius: 5, paddingHorizontal: 4, fontSize: 11, lineHeight: 16, fontWeight: '800' },
  badgeBack: { backgroundColor: colors.accent, color: colors.onAccent },
  badgeNew: { backgroundColor: colors.onBrand, color: colors.brand },
  now: { position: 'absolute', left: 0, right: 0, height: 2, backgroundColor: colors.danger },
  nowDot: { position: 'absolute', left: -4, top: -3, width: 8, height: 8, borderRadius: 4, backgroundColor: colors.danger },
  strip: { gap: space.sm, paddingHorizontal: space.lg },
  arrows: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  month: { ...type.heading, flex: 1 },
  arrow: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.background, alignItems: 'center', justifyContent: 'center' },
  arrowText: { fontSize: 26, lineHeight: 28, color: colors.primary, fontWeight: '600' },
  todayPill: { minHeight: 34, paddingHorizontal: space.md, borderRadius: radius.pill, backgroundColor: colors.background, justifyContent: 'center' },
  today: { color: colors.primary, fontWeight: '700' },
  week: { flexDirection: 'row', gap: 4 },
  day: { flex: 1, borderRadius: radius.md, backgroundColor: colors.background, paddingVertical: 8, alignItems: 'center', gap: 2 },
  weekday: { fontSize: 12, color: colors.textMuted },
  number: { fontFamily: fonts.display, fontSize: 20, color: colors.text },
  dot: { width: 5, height: 5, borderRadius: 3 },
  dotOn: { backgroundColor: colors.accent },
  on: { backgroundColor: colors.brand },
  onText: { color: colors.onBrand },
}));
