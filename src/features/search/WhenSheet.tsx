import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Sheet } from '../../components/Sheet';
import { Button, Chip } from '../../components/ui';
import { colors, radius, space, type, themed } from '../../lib/theme';
import { localTime, shiftDate, todayLocal, weekOf } from '../../lib/time';
import { HOUR_CHOICES, hoursLabel, pickHour, presetOf, PRESETS, type Hours } from './search';

// How far ahead salons take bookings by default.
const DAYS_AHEAD = 30;

type Props = {
  visible: boolean;
  date: string | null;
  hours: Hours | null;
  onApply: (date: string | null, hours: Hours | null) => void;
  onClose: () => void;
};

// Choices are kept here until "Show salons", so closing the panel changes nothing.
export function WhenSheet(p: Props) {
  const { t } = useTranslation();
  const [date, setDate] = useState(p.date);
  const [hours, setHours] = useState(p.hours);
  const today = todayLocal();
  const last = shiftDate(today, DAYS_AHEAD);
  const nowHour = Number(localTime(new Date().toISOString()).slice(0, 2));

  const monday = weekOf(today)[0];
  const weeks = [0, 7, 14, 21, 28, 35].map((n) => weekOf(shiftDate(monday, n))).filter((w) => w[0] <= last);
  // Two weeks cover most bookings and leave room for the hours.
  const [all, setAll] = useState(!!p.date && p.date > shiftDate(monday, 13));
  const month = (d: string) => t(`search.month${Number(d.slice(5, 7))}`);
  const end = all ? last : shiftDate(monday, 13);
  const months = month(today) === month(end) ? month(today) : `${month(today)} – ${month(end)}`;

  function chooseDate(d: string) {
    setDate(d);
    // Hours that have already passed today can't be kept.
    if (d === today && hours && hours.to < nowHour) setHours(null);
  }

  // Picking a time without a day means the next day that still has that time.
  function chooseHours(h: Hours | null) {
    setHours(h);
    if (h && (!date || (date === today && h.to < nowHour))) setDate(h.to < nowHour ? shiftDate(today, 1) : today);
  }

  const footer = (
    <View style={s.footer}>
      <Button label={t('search.clear')} variant="soft" onPress={() => { setDate(null); setHours(null); }} />
      <Button label={t('search.show')} onPress={() => p.onApply(date, date ? hours : null)} style={{ flex: 1 }} />
    </View>
  );

  return (
    <Sheet visible={p.visible} title={t('search.when')} onClose={p.onClose} footer={footer}>
      <View style={s.quick}>
        <Chip label={t('search.today')} on={date === today} onPress={() => chooseDate(today)} />
        <Chip label={t('search.tomorrow')} on={date === shiftDate(today, 1)} onPress={() => chooseDate(shiftDate(today, 1))} />
      </View>

      <Text style={type.strong}>{months}</Text>
      <View>
        <View style={s.week}>
          {weekOf(today).map((d, i) => (
            <Text key={d} style={s.weekday}>{t(`booking.weekdayShort${i + 1}`)}</Text>
          ))}
        </View>
        {weeks.slice(0, all ? weeks.length : 2).map((week) => (
          <View key={week[0]} style={s.week}>
            {week.map((d) => {
              const off = d < today || d > last;
              const on = d === date;
              const day = Number(d.slice(8));
              return (
                <Pressable
                  key={d}
                  accessibilityRole="button"
                  accessibilityLabel={`${day}. ${month(d)}`}
                  accessibilityState={{ selected: on, disabled: off }}
                  disabled={off}
                  onPress={() => chooseDate(d)}
                  style={s.cell}
                >
                  <View style={[s.day, d === today && s.today, on && s.on]}>
                    <Text style={[s.dayText, off && s.offText, on && s.onText]}>{day}</Text>
                  </View>
                </Pressable>
              );
            })}
          </View>
        ))}
        <Pressable accessibilityRole="button" style={s.more} onPress={() => setAll(!all)}>
          <Text style={s.moreText}>{all ? t('search.fewerDays') : t('search.moreDays')}</Text>
        </Pressable>
      </View>

      <Text style={type.heading}>{t('search.startTime')}</Text>
      <View style={s.quick}>
        <Chip label={t('search.any')} on={!hours} onPress={() => setHours(null)} />
        {(['morning', 'afternoon', 'evening'] as const).map((k) => (
          <Chip key={k} label={t(`search.${k}`)} on={presetOf(hours) === k} onPress={() => chooseHours(PRESETS[k])} />
        ))}
      </View>
      <View style={s.hours}>
        {HOUR_CHOICES.map((h) => {
          const off = date === today && h < nowHour;
          const on = !!hours && h >= hours.from && h <= hours.to;
          return (
            <Pressable
              key={h}
              accessibilityRole="button"
              accessibilityState={{ selected: on, disabled: off }}
              disabled={off}
              onPress={() => chooseHours(pickHour(hours, h))}
              style={[s.hour, on && s.on, off && s.hourOff]}
            >
              <Text style={[s.dayText, off && s.offText, on && s.onText]}>{`${String(h).padStart(2, '0')}:00`}</Text>
            </Pressable>
          );
        })}
      </View>
      <Text style={type.muted}>
        {hours ? t('search.between', { range: hoursLabel(hours) }) : t('search.hourHint')}
      </Text>
    </Sheet>
  );
}

const s = themed(() => StyleSheet.create({
  quick: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  week: { flexDirection: 'row' },
  weekday: { flex: 1, textAlign: 'center', fontSize: 12, color: colors.textMuted, paddingBottom: space.xs },
  cell: { flex: 1, alignItems: 'center', paddingVertical: 2 },
  day: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'transparent' },
  today: { borderColor: colors.primary },
  on: { backgroundColor: colors.primary, borderColor: colors.primary },
  dayText: { fontSize: 15, fontWeight: '600', color: colors.text },
  onText: { color: colors.onPrimary },
  offText: { color: colors.border },
  more: { alignSelf: 'center', minHeight: 40, justifyContent: 'center', paddingHorizontal: space.lg },
  moreText: { color: colors.primary, fontWeight: '700' },
  hours: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  hour: { width: '22.6%', minHeight: 44, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
  hourOff: { borderColor: colors.surface },
  footer: { flexDirection: 'row', gap: space.sm },
}));
