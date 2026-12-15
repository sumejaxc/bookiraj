import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';

import type { CalendarBooking } from '../../api/calendar';
import type { TimeOff } from '../../api/timeOff';
import { Photo, TINTS } from '../../components/ui';
import { colors, fonts, radius, space, themed, type } from '../../lib/theme';
import { dateParts, fromMinutes, localDate, localTime, monthWeeks, shiftDate, shiftMonth, toMinutes, todayLocal, weekOf, zonedIso } from '../../lib/time';
import { DAY_END, DAY_START, STEP_MINUTES, layoutDay } from './layoutDay';

const PX_PER_MINUTE = 1.6;
const GUTTER = 50;
// Room above the first hour, so its label is not cut off.
const HEAD = 10;

// "Nina Tahirović" → "Nina T.": fits a narrow column without breaking a word.
const shortName = (full: string) => {
  const [first, ...rest] = full.trim().split(/\s+/);
  return rest.length ? `${first} ${rest[rest.length - 1].charAt(0)}.` : first;
};

type Props = {
  bookings: CalendarBooking[];
  staff: { id: string; name: string; photoUrl?: string | null }[];
  onPressEmpty: (staffId: string, time: string) => void;
  onPressBooking: (id: string) => void;
  // Hairdressers who are away, drawn as hatched blocks; tapping opens that person's page.
  timeOff?: TimeOff[];
  onPressOff?: (staffId: string) => void;
  // The day shown; on today a line marks the time now.
  date?: string;
  // Left free at the end, under floating things.
  bottomSpace?: number;
};

// One column per hairdresser. Tapping an empty place gives the hairdresser and
// the time snapped down to the step; tapping a block gives its booking.
export function DayView({ bookings, staff, onPressEmpty, onPressBooking, date, bottomSpace = 0, timeOff = [], onPressOff }: Props) {
  const { t } = useTranslation();
  const [now, setNow] = useState(() => new Date().toISOString());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date().toISOString()), 60_000);
    return () => clearInterval(timer);
  }, []);
  const screen = useWindowDimensions().width;
  // With few hairdressers the columns share the whole width.
  // Every hairdresser gets an equal share of the screen: side by side, never one under another.
  const width = Math.floor((screen - GUTTER - space.md * 2) / Math.max(1, staff.length));
  const narrow = width < 84;
  // The names stay at the top while the day scrolls.
  const bodyRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const scrolled = useRef(false);
  const firstBooking = bookings.filter((b) => b.status !== 'cancelled').map((b) => toMinutes(localTime(b.startsAt))).sort((a, b) => a - b)[0];
  const startMin = toMinutes(DAY_START);
  const height = (toMinutes(DAY_END) - startMin) * PX_PER_MINUTE;
  const columns = layoutDay(bookings, staff.map((m) => m.id), DAY_START, DAY_END, PX_PER_MINUTE);
  const byId = new Map(bookings.map((b) => [b.id, b]));
  const hours = Array.from({ length: (toMinutes(DAY_END) - startMin) / 60 + 1 }, (_, i) => startMin + i * 60);
  const nowMin = date === localDate(now) ? toMinutes(localTime(now)) : null;
  const nowTop = nowMin !== null && nowMin >= startMin && nowMin <= toMinutes(DAY_END) ? (nowMin - startMin) * PX_PER_MINUTE : null;
  const lines = hours.map((m) => <View key={m} style={[s.line, { top: (m - startMin) * PX_PER_MINUTE }]} />);

  const inset = space.md;

  // Open at the first visit of the day, not at seven in the morning (once the visits have loaded).
  useEffect(() => {
    if (scrolled.current || firstBooking === undefined) return;
    const timer = setTimeout(() => {
      scrolled.current = true;
      bodyRef.current?.scrollTo({ y: Math.max(0, (firstBooking - 30 - startMin) * PX_PER_MINUTE), animated: false });
    }, 60);
    return () => clearTimeout(timer);
  }, [firstBooking, startMin]);
  return (
    <View style={{ flex: 1 }}>
      {/* Names above the day, in the same row grid as the columns. */}
      <View style={[s.sticky, { paddingHorizontal: inset }]}>
        <View style={{ flexDirection: 'row' }}>
          <View style={{ width: GUTTER }} />
          {staff.map((member, n) => {
            const color = TINTS[n % TINTS.length];
            return (
              <View key={member.id} style={[s.headerCell, { width }]}>
                <Photo uri={member.photoUrl ?? null} name={member.name} style={[s.face, { borderColor: color }]} color={color} />
                <Text style={[s.header, narrow && s.headerNarrow, { color }]} numberOfLines={1}>{member.name}</Text>
                <View style={[s.headLine, { backgroundColor: color }]} />
              </View>
            );
          })}
        </View>
      </View>
      <ScrollView
        ref={bodyRef}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingBottom: bottomSpace, paddingHorizontal: inset }}
      >
        <View style={s.row}>
          <View style={{ width: GUTTER }}>
            <View style={{ height, marginTop: HEAD }}>
              {hours.map((m) => (
                <Text key={m} style={[s.hour, { top: (m - startMin) * PX_PER_MINUTE - 8 }]}>
                  {fromMinutes(m)}
                </Text>
              ))}
            </View>
          </View>
          {columns.map((col, i) => {
            const member = staff[i];
            const labelled = new Set<string>();
            return (
              <View key={col.staffId} style={{ width, backgroundColor: `${TINTS[i % TINTS.length]}14` }}>
                <Pressable
                  accessibilityLabel={member.name}
                  style={[s.column, { height, marginTop: HEAD }]}
                  onPress={(e) => {
                    const m = Math.floor(e.nativeEvent.locationY / PX_PER_MINUTE / STEP_MINUTES) * STEP_MINUTES;
                    onPressEmpty(col.staffId, fromMinutes(startMin + m));
                  }}
                >
                  {lines}
                  {date ? timeOff.filter((o) => o.staffId === col.staffId).map((o) => {
                    const origin = Date.parse(zonedIso(date, DAY_START));
                    const visible = toMinutes(DAY_END) - startMin;
                    const top = Math.max(0, (Date.parse(o.from) - origin) / 60_000);
                    const bottom = Math.min(visible, (Date.parse(o.to) - origin) / 60_000);
                    if (bottom <= top) return null;
                    return (
                      <Pressable
                        key={o.id}
                        accessibilityRole="button"
                        accessibilityLabel={`${t('timeOff.off')}: ${t(`timeOff.${o.reason}`)}`}
                        style={[s.off, { top: top * PX_PER_MINUTE, height: (bottom - top) * PX_PER_MINUTE }]}
                        onPress={() => onPressOff?.(col.staffId)}
                      >
                        <Text style={s.offText} numberOfLines={2}>{`${t('timeOff.off')}\n${t(`timeOff.${o.reason}`)}`}</Text>
                      </Pressable>
                    );
                  }) : null}
                  {col.blocks.map((bl, j) => {
                    const b = byId.get(bl.bookingId)!;
                    const first = !labelled.has(b.id);
                    labelled.add(b.id);
                    return (
                      <Pressable
                        key={`${bl.bookingId}-${j}`}
                        accessibilityRole="button"
                        accessibilityLabel={first ? `${localTime(b.startsAt)} ${b.clientName}` : undefined}
                        style={[s.block, bl.kind === 'wait' ? s.wait : [s.busy, { backgroundColor: TINTS[i % TINTS.length] }], b.source === 'app' && bl.kind !== 'wait' && s.fromApp, { top: bl.top, height: bl.height }]}
                        onPress={() => onPressBooking(b.id)}
                      >
                        {first && b.visit && !narrow ? (
                          <Text style={[s.badge, b.visit === 1 ? s.badgeNew : s.badgeBack]}>
                            {b.visit === 1 ? t('calendar.newClient') : `${b.visit}×`}
                          </Text>
                        ) : null}
                        {first ? (
                          <>
                            <Text style={[s.blockText, narrow && s.blockNarrow, b.visit && !narrow ? s.beside : null, bl.kind === 'wait' && s.waitText]} numberOfLines={1}>{localTime(b.startsAt)}</Text>
                            {bl.height >= 40 ? (
                              <Text style={[s.blockText, s.blockName, bl.kind === 'wait' && s.waitText]} numberOfLines={Math.max(1, Math.floor((bl.height - 24) / 17))}>
                                {narrow ? b.clientName.trim().split(/\s+/)[0] : `${shortName(b.clientName)}\n${b.services.join(', ')}`}
                              </Text>
                            ) : null}
                          </>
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
        </View>
      </ScrollView>
    </View>
  );
}

// The week of `date` to pick a day from, with arrows to the weeks around it.
export function WeekStrip({ date, onChange }: { date: string; onChange: (date: string) => void }) {
  const { t } = useTranslation();
  const today = todayLocal();
  // The month title opens a whole month to pick from.
  const [open, setOpen] = useState(false);
  const month = `${t(`search.month${Number(date.slice(5, 7))}`)} ${date.slice(0, 4)}`;
  const step = open ? 'month' : 'week';
  const go = (dir: number) => onChange(open ? shiftMonth(date, dir) : shiftDate(date, dir * 7));
  const arrow = (dir: number, label: string, glyph: string) => (
    <Pressable accessibilityRole="button" accessibilityLabel={label} style={s.arrow} onPress={() => go(dir)}>
      <Text style={s.arrowText}>{glyph}</Text>
    </Pressable>
  );
  const cell = (d: string, faded?: boolean) => {
    const p = dateParts(d);
    const on = d === date;
    return (
      <Pressable key={d} accessibilityRole="button" accessibilityLabel={p.dayMonth} accessibilityState={{ selected: on }} style={[s.day, on && s.on, faded && s.faded]} onPress={() => { onChange(d); setOpen(false); }}>
        {open ? null : <Text style={[s.weekday, on && s.onText]}>{t(`booking.weekdayShort${p.weekday}`)}</Text>}
        <Text style={[s.number, on && s.onText]}>{Number(d.slice(8))}</Text>
        <View style={[s.dot, d === today && s.dotOn]} />
      </Pressable>
    );
  };
  return (
    <View style={s.strip}>
      <View style={s.arrows}>
        <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} accessibilityLabel={month} style={s.monthButton} onPress={() => setOpen((v) => !v)}>
          <Text style={s.month}>{month}</Text>
          <Text style={s.chevron}>{open ? '▴' : '▾'}</Text>
        </Pressable>
        {date !== today ? (
          <Pressable accessibilityRole="button" style={s.todayPill} onPress={() => { onChange(today); setOpen(false); }}>
            <Text style={s.today}>{t('calendar.today')}</Text>
          </Pressable>
        ) : null}
        {arrow(-1, t(step === 'month' ? 'calendar.prevMonth' : 'calendar.prevWeek'), '‹')}
        {arrow(1, t(step === 'month' ? 'calendar.nextMonth' : 'calendar.nextWeek'), '›')}
      </View>
      {open ? (
        <View style={s.monthGrid}>
          <View style={s.week}>
            {[1, 2, 3, 4, 5, 6, 7].map((n) => <Text key={n} style={s.gridHead}>{t(`booking.weekdayShort${n}`)}</Text>)}
          </View>
          {monthWeeks(date).map((w) => (
            <View key={w[0]} style={s.week}>{w.map((d) => cell(d, d.slice(5, 7) !== date.slice(5, 7)))}</View>
          ))}
        </View>
      ) : (
        <View style={s.week}>{weekOf(date).map((d) => cell(d))}</View>
      )}
    </View>
  );
}

const s = themed(() => StyleSheet.create({
  row: { flexDirection: 'row' },
  sticky: { flexDirection: 'row', backgroundColor: colors.background, paddingTop: 4 },
  headerCell: { alignItems: 'center', gap: 4 },
  headLine: { height: 5, alignSelf: 'stretch' },
  face: { width: 44, height: 44, borderRadius: 22, borderWidth: 3 },
  header: { fontSize: 15, fontWeight: '800' },
  headerNarrow: { fontSize: 12 },
  hour: { position: 'absolute', left: 0, width: GUTTER - 8, textAlign: 'right', fontSize: 13, lineHeight: 16, fontWeight: '600', color: colors.textMuted },
  column: { borderLeftWidth: StyleSheet.hairlineWidth, borderRightWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  line: { position: 'absolute', left: 0, right: 0, height: StyleSheet.hairlineWidth, backgroundColor: colors.border },
  block: { position: 'absolute', left: 3, right: 3, borderRadius: radius.sm, paddingHorizontal: 6, paddingTop: 3, overflow: 'hidden' },
  busy: { backgroundColor: colors.brand },
  // Booked by the client in the app: the amber of the logo's booked slot.
  fromApp: { borderLeftWidth: 4, borderLeftColor: colors.accent },
  wait: { backgroundColor: colors.tint },
  blockText: { color: colors.onBrand, fontSize: 14, lineHeight: 18, fontWeight: '700' },
  waitText: { color: colors.text },
  beside: { paddingRight: 34 },
  blockNarrow: { fontSize: 12 },
  blockName: { fontSize: 13, lineHeight: 17, fontWeight: '600' },
  badge: { position: 'absolute', top: 3, right: 3, overflow: 'hidden', borderRadius: 5, paddingHorizontal: 4, fontSize: 12, lineHeight: 18, fontWeight: '800' },
  badgeBack: { backgroundColor: colors.accent, color: colors.onAccent },
  badgeNew: { backgroundColor: colors.onBrand, color: colors.brand },
  off: { position: 'absolute', left: 3, right: 3, borderRadius: radius.sm, padding: 6, backgroundColor: colors.tint, borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.textMuted, overflow: 'hidden' },
  offText: { fontSize: 14, fontWeight: '700', color: colors.text },
  now: { position: 'absolute', left: 0, right: 0, height: 2, backgroundColor: colors.danger },
  nowDot: { position: 'absolute', left: -4, top: -3, width: 8, height: 8, borderRadius: 4, backgroundColor: colors.danger },
  strip: { gap: space.sm, paddingHorizontal: space.md },
  arrows: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  monthButton: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 40 },
  chevron: { fontSize: 14, color: colors.primary },
  faded: { opacity: 0.35 },
  monthGrid: { gap: 4 },
  gridHead: { flex: 1, textAlign: 'center', fontSize: 12, color: colors.textMuted },
  month: { ...type.heading },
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
