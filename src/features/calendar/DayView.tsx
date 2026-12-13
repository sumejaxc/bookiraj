import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import type { CalendarBooking } from '../../api/calendar';
import { colors } from '../../lib/theme';
import { dateParts, fromMinutes, localTime, shiftDate, toMinutes, todayLocal, weekOf } from '../../lib/time';
import { DAY_END, DAY_START, STEP_MINUTES, layoutDay } from './layoutDay';

const PX_PER_MINUTE = 1.2;
const COLUMN_WIDTH = 120;
const GUTTER = 48;

type Props = {
  bookings: CalendarBooking[];
  staff: { id: string; name: string }[];
  onPressEmpty: (staffId: string, time: string) => void;
  onPressBooking: (id: string) => void;
};

// One column per hairdresser. Tapping an empty place gives the hairdresser and
// the time snapped down to the step; tapping a block gives its booking.
export function DayView({ bookings, staff, onPressEmpty, onPressBooking }: Props) {
  const startMin = toMinutes(DAY_START);
  const height = (toMinutes(DAY_END) - startMin) * PX_PER_MINUTE;
  const columns = layoutDay(bookings, staff.map((m) => m.id), DAY_START, DAY_END, PX_PER_MINUTE);
  const byId = new Map(bookings.map((b) => [b.id, b]));
  const hours = Array.from({ length: (toMinutes(DAY_END) - startMin) / 60 + 1 }, (_, i) => startMin + i * 60);
  const lines = hours.map((m) => <View key={m} style={[s.line, { top: (m - startMin) * PX_PER_MINUTE }]} />);

  return (
    <ScrollView>
      <View style={s.row}>
        <View style={{ width: GUTTER }}>
          <View style={s.headerCell} />
          <View style={{ height }}>
            {hours.map((m) => (
              <Text key={m} style={[s.hour, { top: (m - startMin) * PX_PER_MINUTE - 7 }]}>
                {fromMinutes(m)}
              </Text>
            ))}
          </View>
        </View>
        <ScrollView horizontal>
          {columns.map((col, i) => {
            const member = staff[i];
            const labelled = new Set<string>();
            return (
              <View key={col.staffId} style={{ width: COLUMN_WIDTH }}>
                <Text style={[s.headerCell, s.header]} numberOfLines={1}>
                  {member.name}
                </Text>
                <Pressable
                  accessibilityLabel={member.name}
                  style={[s.column, { height }]}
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
                        style={[s.block, bl.kind === 'wait' ? s.wait : s.busy, { top: bl.top, height: bl.height }]}
                        onPress={() => onPressBooking(b.id)}
                      >
                        {first ? (
                          <Text style={s.blockText} numberOfLines={Math.max(1, Math.floor(bl.height / 14))}>
                            {`${localTime(b.startsAt)} ${b.clientName}\n${b.services.join(', ')}`}
                          </Text>
                        ) : null}
                      </Pressable>
                    );
                  })}
                </Pressable>
              </View>
            );
          })}
        </ScrollView>
      </View>
    </ScrollView>
  );
}

// Arrows for the previous/next day, Today, and the week of `date` to pick from.
export function WeekStrip({ date, onChange }: { date: string; onChange: (date: string) => void }) {
  const { t } = useTranslation();
  return (
    <View style={s.strip}>
      <View style={s.arrows}>
        <Pressable accessibilityRole="button" accessibilityLabel={t('calendar.prevDay')} style={s.arrow} onPress={() => onChange(shiftDate(date, -1))}>
          <Text style={s.arrowText}>‹</Text>
        </Pressable>
        <Pressable accessibilityRole="button" style={s.arrow} onPress={() => onChange(todayLocal())}>
          <Text style={s.today}>{t('calendar.today')}</Text>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel={t('calendar.nextDay')} style={s.arrow} onPress={() => onChange(shiftDate(date, 1))}>
          <Text style={s.arrowText}>›</Text>
        </Pressable>
      </View>
      <View style={s.week}>
        {weekOf(date).map((d) => {
          const p = dateParts(d);
          const on = d === date;
          return (
            <Pressable key={d} accessibilityRole="button" accessibilityState={{ selected: on }} style={[s.day, on && s.on]} onPress={() => onChange(d)}>
              <Text style={[s.dayText, on && s.onText]}>{t(`booking.weekdayShort${p.weekday}`)}</Text>
              <Text style={[s.dayText, on && s.onText]}>{p.dayMonth}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row' },
  headerCell: { height: 28 },
  header: { color: colors.text, fontWeight: '600', textAlign: 'center', paddingTop: 4 },
  hour: { position: 'absolute', left: 0, width: GUTTER - 6, textAlign: 'right', fontSize: 12, color: colors.textMuted },
  column: { borderLeftWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  line: { position: 'absolute', left: 0, right: 0, height: StyleSheet.hairlineWidth, backgroundColor: '#ddd' },
  block: { position: 'absolute', left: 3, right: 3, borderRadius: 4, paddingHorizontal: 4, overflow: 'hidden' },
  busy: { backgroundColor: colors.primary },
  wait: { backgroundColor: '#cfe5fb' },
  blockText: { color: '#fff', fontSize: 12, fontWeight: '600' },
  strip: { gap: 8 },
  arrows: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  arrow: { paddingHorizontal: 14, paddingVertical: 6 },
  arrowText: { fontSize: 24, color: colors.primary, fontWeight: '600' },
  today: { color: colors.primary, fontWeight: '600' },
  week: { flexDirection: 'row', justifyContent: 'space-between' },
  day: { flex: 1, marginHorizontal: 2, borderWidth: 1, borderColor: colors.border, borderRadius: 8, paddingVertical: 6, alignItems: 'center' },
  dayText: { color: colors.text, fontWeight: '600', fontSize: 12 },
  on: { backgroundColor: colors.primary, borderColor: colors.primary },
  onText: { color: '#fff' },
});
