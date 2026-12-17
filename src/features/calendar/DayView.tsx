import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';

import type { CalendarBooking } from '../../api/calendar';
import type { TimeOff } from '../../api/timeOff';
import { Photo, TINTS } from '../../components/ui';
import { serviceColor } from '../../lib/serviceColors';
import { colors, fonts, radius, space, themed, type } from '../../lib/theme';
import { dateParts, fromMinutes, localDate, localTime, monthWeeks, shiftDate, shiftMonth, toMinutes, todayLocal, weekOf, zonedIso } from '../../lib/time';
import { DAY_END, DAY_START, STEP_MINUTES, layoutDay } from './layoutDay';

// Tall enough for name, service, price and time on a half-hour card.
const PX_PER_MINUTE = 2.2;
const LINE = 14;
const GUTTER = 50;
// Room above the first hour, so its label is not cut off.
const HEAD = 10;

// "Nina Tahirović" → "Nina T.": fits a narrow column without breaking a word.
const shortName = (full: string) => {
  const [first, ...rest] = full.trim().split(/\s+/);
  return rest.length ? `${first} ${rest[rest.length - 1].charAt(0)}.` : first;
};

// An opaque pastel of a hairdresser's colour, so a card hides what is under it.
const pastel = (hex: string, over: string, amount = 0.2) => {
  const part = (c: string, i: number) => parseInt(c.slice(1 + i * 2, 3 + i * 2), 16);
  return `#${[0, 1, 2].map((i) => Math.round(part(hex, i) * amount + part(over, i) * (1 - amount)).toString(16).padStart(2, '0')).join('')}`;
};

// The stretches of the shown day (minutes) when a hairdresser is not working. A gap between
// two working stretches is a break and gets a label; no working stretch at all greys the day.
export function workSpans(rows: { from: string; to: string }[], dayStart: number, dayEnd: number): { from: number; to: number; label: boolean }[] {
  const work = rows.map((r) => ({ from: toMinutes(r.from), to: toMinutes(r.to) })).sort((a, b) => a.from - b.from);
  if (work.length === 0) return [{ from: dayStart, to: dayEnd, label: false }];
  const out: { from: number; to: number; label: boolean }[] = [];
  let at = dayStart;
  work.forEach((w, i) => {
    const from = Math.max(at, dayStart);
    const to = Math.min(w.from, dayEnd);
    if (to > from) out.push({ from, to, label: i > 0 });
    at = Math.max(at, w.to);
  });
  if (at < dayEnd) out.push({ from: Math.max(at, dayStart), to: dayEnd, label: false });
  return out;
}

// One column of the calendar: a hairdresser on a day. A day view has one column per
// hairdresser; the three-day view has one per day for a single hairdresser.
export type DayColumn = { id: string; staffId: string; date: string; title: string; face?: { photoUrl: string | null; name: string }; color: string };

type Props = {
  bookings: CalendarBooking[];
  columns: DayColumn[];
  onPressEmpty: (staffId: string, time: string, date: string) => void;
  onPressBooking: (id: string) => void;
  // Hairdressers who are away, drawn as hatched blocks; tapping opens that person's page.
  timeOff?: TimeOff[];
  onPressOff?: (staffId: string) => void;
  // When each hairdresser works on the day shown; the rest is greyed out. Left out: nothing is greyed.
  working?: { staffId: string; weekday: number; from: string; to: string }[];
  // Left free at the end, under floating things.
  bottomSpace?: number;
};

// One column per hairdresser. Tapping an empty place gives the hairdresser and
// the time snapped down to the step; tapping a block gives its booking.
export function DayView({ bookings, columns, onPressEmpty, onPressBooking, bottomSpace = 0, timeOff = [], onPressOff, working }: Props) {
  const { t } = useTranslation();
  const [now, setNow] = useState(() => new Date().toISOString());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date().toISOString()), 60_000);
    return () => clearInterval(timer);
  }, []);
  const screen = useWindowDimensions().width;
  // With few hairdressers the columns share the whole width.
  // Every hairdresser gets an equal share of the screen: side by side, never one under another.
  const width = Math.floor((screen - GUTTER - space.md * 2) / Math.max(1, columns.length));
  const narrow = width < 84;
  // The names stay at the top while the day scrolls.
  const bodyRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const scrolled = useRef<string | false>(false);
  const viewKey = columns.map((c) => c.id).join(',');
  const firstBooking = bookings.filter((b) => b.status !== 'cancelled').map((b) => toMinutes(localTime(b.startsAt))).sort((a, b) => a - b)[0];
  // The day stretches beyond the usual hours to show the time now, or a late visit.
  const nowMin = columns.some((c) => c.date === localDate(now)) ? toMinutes(localTime(now)) : null;
  const shown = bookings.filter((x) => x.status !== 'cancelled');
  const starts = shown.map((x) => toMinutes(localTime(x.startsAt)));
  const ends = shown.map((x) => toMinutes(localTime(x.startsAt)) + (Date.parse(x.endsAt) - Date.parse(x.startsAt)) / 60_000);
  const extra = nowMin === null ? [] : [nowMin];
  const startMin = Math.floor(Math.min(toMinutes(DAY_START), ...starts, ...extra) / 60) * 60;
  const endMin = Math.min(24 * 60, Math.ceil(Math.max(toMinutes(DAY_END), ...ends, ...extra.map((m) => m + 30)) / 60) * 60);
  const height = (endMin - startMin) * PX_PER_MINUTE;
  const laid = columns.map((c) => layoutDay(bookings.filter((b) => localDate(b.startsAt) === c.date), [c.staffId], fromMinutes(startMin), fromMinutes(endMin), PX_PER_MINUTE)[0]);
  const byId = new Map(bookings.map((b) => [b.id, b]));
  const hours = Array.from({ length: (endMin - startMin) / 60 + 1 }, (_, i) => startMin + i * 60);
  const nowTop = nowMin === null ? null : (nowMin - startMin) * PX_PER_MINUTE;
  const lines = hours.map((m) => <View key={m} style={[s.line, { top: (m - startMin) * PX_PER_MINUTE }]} />);

  const inset = space.md;

  // Today opens at the hour it is now; another day at its first visit (once the visits have loaded).
  const opensAt = nowMin !== null ? Math.floor(nowMin / 60) * 60 : firstBooking === undefined ? null : firstBooking - 30;
  useEffect(() => {
    if (scrolled.current === viewKey || opensAt === null) return;
    const timer = setTimeout(() => {
      scrolled.current = viewKey;
      bodyRef.current?.scrollTo({ y: Math.max(0, (opensAt - startMin) * PX_PER_MINUTE), animated: false });
    }, 60);
    return () => clearTimeout(timer);
  }, [opensAt, startMin, viewKey]);
  return (
    <View style={{ flex: 1 }}>
      {/* Names above the day, in the same row grid as the columns. */}
      <View style={[s.sticky, { paddingHorizontal: inset }]}>
        <View style={{ flexDirection: 'row' }}>
          <View style={{ width: GUTTER }} />
          {columns.map((c) => (
            <View key={c.id} style={[s.headerCell, { width }]}>
              {c.face ? <Photo uri={c.face.photoUrl} name={c.face.name} style={[s.face, { borderColor: c.color }]} color={c.color} /> : null}
              <Text style={[s.header, narrow && s.headerNarrow, { color: c.color }]} numberOfLines={1}>{c.title}</Text>
              <View style={[s.headLine, { backgroundColor: c.color }]} />
            </View>
          ))}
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
              {hours.filter((m) => nowMin === null || Math.abs(m - nowMin) >= 10).map((m) => (
                <Text key={m} style={[s.hour, { top: (m - startMin) * PX_PER_MINUTE - 8 }]}>
                  {fromMinutes(m)}
                </Text>
              ))}
            </View>
          </View>
          {laid.map((col, i) => {
            const column = columns[i];
            return (
              <View key={column.id} style={{ width }}>
                <Pressable
                  accessibilityLabel={column.title}
                  style={[s.column, { height, marginTop: HEAD }]}
                  onPress={(e) => {
                    const m = Math.floor(e.nativeEvent.locationY / PX_PER_MINUTE / STEP_MINUTES) * STEP_MINUTES;
                    onPressEmpty(column.staffId, fromMinutes(startMin + m), column.date);
                  }}
                >
                  {lines}
                  {working ? workSpans(working.filter((h) => h.staffId === column.staffId && h.weekday === dateParts(column.date).weekday), startMin, endMin).map((g) => (
                    <View key={g.from} pointerEvents="none" style={[s.closed, { top: (g.from - startMin) * PX_PER_MINUTE, height: (g.to - g.from) * PX_PER_MINUTE }]}>
                      {g.label && (g.to - g.from) * PX_PER_MINUTE >= 34 ? <Text style={s.closedText} numberOfLines={2}>{`${fromMinutes(g.from)} – ${fromMinutes(g.to)}\n${t('timeOff.break')}`}</Text> : null}
                    </View>
                  )) : null}
                  {timeOff.filter((o) => o.staffId === column.staffId).map((o) => {
                    const origin = Date.parse(zonedIso(column.date, fromMinutes(startMin)));
                    const visible = endMin - startMin;
                    const top = Math.max(0, (Date.parse(o.from) - origin) / 60_000);
                    const bottom = Math.min(visible, (Date.parse(o.to) - origin) / 60_000);
                    if (bottom <= top) return null;
                    return (
                      <Pressable
                        key={o.id}
                        accessibilityRole="button"
                        accessibilityLabel={`${t('timeOff.off')}: ${t(`timeOff.${o.reason}`)}`}
                        style={[s.off, { top: top * PX_PER_MINUTE, height: (bottom - top) * PX_PER_MINUTE }]}
                        onPress={() => onPressOff?.(column.staffId)}
                      >
                        <Text style={s.offText} numberOfLines={3}>{`${localTime(o.from)} – ${localTime(o.to)}\n${t(`timeOff.${o.reason}`)}`}</Text>
                      </Pressable>
                    );
                  })}
                  {col.blocks.map((bl) => {
                    const b = byId.get(bl.bookingId)!;
                    // The colour of the (first) service; the hairdresser's own if none is known.
                    const color = b.services[0] ? serviceColor(b.serviceColors?.[0], b.services[0]) : column.color;
                    // As many lines as fit.
                    const fit = Math.max(1, Math.floor((bl.height - 4) / LINE));
                    const who = narrow ? b.clientName.trim().split(/\s+/)[0] : shortName(b.clientName);
                    const range = `${localTime(b.startsAt)}${narrow ? '–' : ' – '}${localTime(b.endsAt)}`;
                    type Line = { text: string; bold?: boolean; red?: boolean };
                    const all: Line[] = [
                      ...(b.noShow ? [{ text: t('calendar.noShow'), bold: true, red: true }] : []),
                      { text: range },
                      { text: who, bold: true },
                      { text: b.services.join(', ') },
                    ].filter((l) => l.text);
                    // A short card has room for one line: the start and the name.
                    const details: Line[] = fit === 1 ? [{ text: `${localTime(b.startsAt)} ${who}`, bold: true, red: b.noShow }] : all.slice(0, fit);
                    return (
                      <Pressable
                        key={bl.bookingId}
                        accessibilityRole="button"
                        accessibilityLabel={`${localTime(b.startsAt)} ${b.clientName}`}
                        style={[s.block, { top: bl.top, height: bl.height - 1, backgroundColor: pastel(color, colors.background, 0.24), borderLeftColor: b.noShow ? colors.danger : color }, bl.nested && s.nested]}
                        onPress={() => onPressBooking(b.id)}
                      >
                        {details.map((line, n) => (
                          <Text key={n} style={[s.blockText, line.bold && s.blockName, line.red && s.noShowText]} numberOfLines={1}>{line.text}</Text>
                        ))}
                      </Pressable>
                    );
                  })}
                </Pressable>
              </View>
            );
          })}
          {nowTop !== null ? (
            <View pointerEvents="none" style={[s.now, { top: HEAD + nowTop - 9 }]}>
              <Text style={s.nowTime}>{fromMinutes(nowMin!)}</Text>
              <View style={s.nowLine} />
            </View>
          ) : null}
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
  line: { position: 'absolute', left: 0, right: 0, height: StyleSheet.hairlineWidth, backgroundColor: colors.border, opacity: 0.7 },
  block: { position: 'absolute', left: 2, right: 2, borderRadius: radius.sm, borderLeftWidth: 4, paddingHorizontal: 5, paddingTop: 2, overflow: 'hidden' },
  // A visit inside another one's waiting time leaves its edge in view.
  nested: { left: 14, borderWidth: 1, borderColor: colors.background },
  blockText: { color: colors.text, fontSize: 12, lineHeight: LINE },
  blockName: { fontWeight: '800' },
  noShowText: { color: colors.danger },
  off: { position: 'absolute', left: 2, right: 2, borderRadius: radius.sm, padding: 5, backgroundColor: pastel(colors.textMuted, colors.background, 0.28), overflow: 'hidden' },
  offText: { fontSize: 12, lineHeight: LINE, fontWeight: '700', color: colors.text },
  closed: { position: 'absolute', left: 0, right: 0, backgroundColor: pastel(colors.textMuted, colors.background, 0.1), paddingHorizontal: 5, paddingTop: 2 },
  closedText: { fontSize: 11, lineHeight: 13, color: colors.textMuted },
  now: { position: 'absolute', left: 0, right: 0, height: 18, flexDirection: 'row', alignItems: 'center' },
  nowTime: { width: GUTTER - 4, textAlign: 'center', overflow: 'hidden', borderRadius: 9, backgroundColor: colors.danger, color: colors.background, fontSize: 11, lineHeight: 18, fontWeight: '800' },
  nowLine: { flex: 1, height: 2, backgroundColor: colors.danger },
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
