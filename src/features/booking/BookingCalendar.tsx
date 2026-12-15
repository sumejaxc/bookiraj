import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, radius, space, type, themed } from '../../lib/theme';
import { weekOf, shiftDate } from '../../lib/time';

type Props = {
  // The days that can be booked, in order.
  days: string[];
  // Free start times per day; undefined while unknown, when every day can be opened.
  free: Map<string, number> | undefined;
  selected: string | null;
  onPick: (day: string) => void;
  // Booked-up days, which can still be tapped to wait for a free time.
  full?: Set<string>;
  onFull?: (day: string) => void;
};

// One to three squares, like the blocks of the logo: the more, the freer the day.
export const squares = (free: number) => (free <= 0 ? 0 : free < 5 ? 1 : free < 12 ? 2 : 3);

export function BookingCalendar({ days, free, selected, onPick, full, onFull }: Props) {
  const { t } = useTranslation();
  const months = [...new Set(days.map((d) => d.slice(0, 7)))];
  const [turned, setTurned] = useState<string | null>(null);
  const month = turned ?? (selected ?? days[0]).slice(0, 7);
  const at = months.indexOf(month);

  // Whole weeks, Monday first, covering this month.
  const weeks = [weekOf(`${month}-01`)];
  for (let next = shiftDate(weeks[0][0], 7); next.slice(0, 7) === month; next = shiftDate(next, 7)) weeks.push(weekOf(next));
  // Weeks already behind us only take up room.
  const shown = weeks.filter((w) => w[6] >= days[0]);

  const arrow = (to: number, label: string, glyph: string) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !months[to] }}
      disabled={!months[to]}
      onPress={() => setTurned(months[to])}
      style={[s.arrow, !months[to] && { opacity: 0.25 }]}
    >
      <Text style={s.arrowText}>{glyph}</Text>
    </Pressable>
  );

  return (
    <View style={s.panel}>
      <View style={s.head}>
        {arrow(at - 1, t('booking.previousMonth'), '‹')}
        <Text style={s.month}>{`${t(`search.month${Number(month.slice(5))}`)} ${month.slice(0, 4)}`}</Text>
        {arrow(at + 1, t('booking.nextMonth'), '›')}
      </View>
      <View style={s.week}>
        {weekOf(days[0]).map((d, i) => (
          <Text key={d} style={s.weekday}>{t(`booking.weekdayShort${i + 1}`)}</Text>
        ))}
      </View>
      {shown.map((week) => (
        <View key={week[0]} style={s.week}>
          {week.map((d) => {
            if (d.slice(0, 7) !== month) return <View key={d} style={s.cell} />;
            const count = free?.get(d) ?? 0;
            const off = !days.includes(d) || (!!free && count === 0);
            const on = d === selected;
            const booked = off && !!onFull && !!full?.has(d);
            return (
              <Pressable
                key={d}
                testID={off ? undefined : `day-${d}`}
                accessibilityRole="button"
                accessibilityLabel={`${Number(d.slice(8))}. ${t(`search.month${Number(d.slice(5, 7))}`)}`}
                accessibilityState={{ selected: on, disabled: off && !booked }}
                disabled={off && !booked}
                onPress={() => (booked ? onFull!(d) : onPick(d))}
                style={s.cell}
              >
                <View style={[s.day, on && s.on]}>
                  <Text style={[s.number, off && s.off, on && s.onText]}>{Number(d.slice(8))}</Text>
                  <View style={s.squares}>
                    {booked ? <View style={s.hollow} /> : off ? null : Array.from({ length: squares(count) }, (_, i) => <View key={i} style={[s.square, on && s.squareOn]} />)}
                  </View>
                </View>
              </Pressable>
            );
          })}
        </View>
      ))}
      <View style={s.legend}>
        <View style={s.squares}>
          {[0, 1, 2].map((i) => <View key={i} style={s.square} />)}
        </View>
        <Text style={s.legendText}>{t('booking.legend')}</Text>
      </View>
      {full?.size ? (
        <View style={[s.legend, { paddingTop: 0 }]}>
          <View style={s.hollow} />
          <Text style={s.legendText}>{t('waiting.legend')}</Text>
        </View>
      ) : null}
    </View>
  );
}

const faint = 'rgba(255, 255, 255, 0.32)';
const s = themed(() => StyleSheet.create({
  panel: { backgroundColor: colors.brand, borderRadius: 28, padding: space.md, paddingBottom: space.lg, gap: space.xs },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  month: { ...type.heading, fontSize: 20, color: colors.onBrand },
  arrow: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  arrowText: { color: colors.onBrand, fontSize: 30, lineHeight: 32 },
  week: { flexDirection: 'row' },
  weekday: { flex: 1, textAlign: 'center', color: colors.onBrand, opacity: 0.65, fontSize: 12, paddingBottom: space.xs },
  cell: { flex: 1, alignItems: 'center', paddingVertical: 2 },
  day: { width: 42, height: 48, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center', gap: 4 },
  on: { backgroundColor: colors.accent },
  number: { fontSize: 17, fontWeight: '700', color: colors.onBrand },
  onText: { color: colors.onAccent },
  off: { color: faint, fontWeight: '400' },
  squares: { flexDirection: 'row', gap: 2, height: 6 },
  square: { width: 6, height: 6, borderRadius: 1.5, backgroundColor: colors.accent },
  squareOn: { backgroundColor: colors.onAccent },
  hollow: { width: 6, height: 6, borderRadius: 1.5, borderWidth: 1, borderColor: colors.accent },
  legend: { flexDirection: 'row', gap: space.sm, alignItems: 'center', justifyContent: 'center', paddingTop: space.sm },
  legendText: { color: colors.onBrand, opacity: 0.75, fontSize: 12 },
}));
