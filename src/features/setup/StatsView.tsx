import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { changePct, type Period, type Stats } from '../../api/stats';
import { Page, Panel } from '../../components/Panel';
import { formatKm } from '../../lib/format';
import { colors, fonts, radius, space, themed, type } from '../../lib/theme';

const PERIODS: Period[] = ['week', 'month', 'quarter'];
const BAR = 96; // px, the tallest weekday bar

// Income and bookings against the period before, the busy days, the workers.
export function StatsView({ period, setPeriod, data: d, failed }: { period: Period; setPeriod: (p: Period) => void; data?: Stats; failed?: boolean }) {
  const { t } = useTranslation();
  const when = t(period === 'week' ? 'stats.vsWeek' : period === 'month' ? 'stats.vsMonth' : 'stats.vsQuarter');

  // Just the number, for the small cards: the big card says what it is compared with.
  const short = (now: number, before: number) => {
    const pct = changePct(now, before);
    return pct === null ? '' : `${pct > 0 ? '+' : pct < 0 ? '−' : ''}${Math.abs(pct)}%`;
  };
  const delta = (now: number, before: number) => {
    const pct = changePct(now, before);
    if (pct === null) return t('stats.fresh');
    if (pct === 0) return t('stats.same', { when });
    return t(pct > 0 ? 'stats.upPct' : 'stats.downPct', { pct: Math.abs(pct), when });
  };

  const busiest = d ? d.byWeekday.indexOf(Math.max(...d.byWeekday)) : -1;
  const peak = d ? Math.max(1, ...d.byWeekday) : 1;
  const topIncome = d ? Math.max(1, ...d.byStaff.map((x) => x.income)) : 1;

  return (
    <Page>
      <View style={s.switch}>
        {PERIODS.map((p) => (
          <Pressable key={p} accessibilityRole="button" accessibilityState={{ selected: p === period }} style={[s.seg, p === period && s.segOn]} onPress={() => setPeriod(p)}>
            <Text style={[s.segText, p === period && s.segTextOn]}>{t(`stats.${p}`)}</Text>
          </Pressable>
        ))}
      </View>

      {failed ? <Text style={s.empty}>{t('stats.loadFailed')}</Text> : null}
      {d ? (
        <>
          <View style={s.hero}>
            <Text style={s.heroLabel}>{t('stats.income')}</Text>
            <Text style={s.heroValue} numberOfLines={1} adjustsFontSizeToFit>{formatKm(d.current.income)}</Text>
            <Text style={s.heroDelta}>{delta(d.current.income, d.previous.income)}</Text>
          </View>

          <View style={s.cards}>
            <View style={s.card}>
              <Text style={s.cardValue}>{d.current.bookings}</Text>
              <Text style={s.cardLabel}>{t('stats.bookings')}</Text>
              <Text style={s.cardDelta} numberOfLines={1}>{short(d.current.bookings, d.previous.bookings)}</Text>
            </View>
            <View style={s.card}>
              <Text style={s.cardValue}>{d.current.newClients}</Text>
              <Text style={s.cardLabel}>{t('stats.newClients')}</Text>
              <Text style={s.cardDelta} numberOfLines={1}>{short(d.current.newClients, d.previous.newClients)}</Text>
            </View>
            <View style={s.card}>
              <Text style={s.cardValue}>{d.current.cancelled}</Text>
              <Text style={s.cardLabel}>{t('stats.cancelled')}</Text>
            </View>
          </View>

          {d.current.bookings === 0 ? <Text style={s.empty}>{t('stats.empty')}</Text> : (
            <>
              <Panel title={t('stats.byDay')}>
                <View style={s.bars}>
                  {d.byWeekday.map((n, i) => (
                    <View key={i} style={s.barCol}>
                      <Text style={s.barCount}>{n || ''}</Text>
                      <View style={[s.bar, i === busiest ? s.barTop : s.barRest, { height: Math.max(4, (n / peak) * BAR) }]} />
                      <Text style={[s.barDay, i === busiest && s.barDayTop]}>{t(`booking.weekdayShort${i + 1}`)}</Text>
                    </View>
                  ))}
                </View>
                {busiest >= 0 ? <Text style={type.muted}>{t('stats.busiest', { day: t(`setup.weekday${busiest + 1}`) })}</Text> : null}
              </Panel>

              <Panel title={t('stats.byStaff')}>
                {d.byStaff.map((w) => (
                  <View key={w.id} style={s.worker}>
                    <View style={s.workerTop}>
                      <Text style={s.workerName} numberOfLines={1}>{w.name}</Text>
                      <Text style={s.workerIncome}>{formatKm(w.income)}</Text>
                    </View>
                    <View style={s.track}><View style={[s.fill, { width: `${Math.max(3, (w.income / topIncome) * 100)}%` }]} /></View>
                    <Text style={type.muted}>{`${w.bookings} ${t('stats.bookingsShort')}`}</Text>
                  </View>
                ))}
              </Panel>
            </>
          )}
          <Text style={s.note}>{t('stats.note')}</Text>
        </>
      ) : null}
    </Page>
  );
}

const s = themed(() => StyleSheet.create({
  switch: { flexDirection: 'row', backgroundColor: colors.background, borderRadius: radius.pill, padding: 4 },
  seg: { flex: 1, minHeight: 40, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  segOn: { backgroundColor: colors.brand },
  segText: { fontSize: 15, fontWeight: '800', color: colors.textMuted },
  segTextOn: { color: colors.onBrand },
  empty: { ...type.body, textAlign: 'center', paddingVertical: space.lg },
  hero: { backgroundColor: colors.brand, borderRadius: 28, padding: space.xl, gap: 2 },
  heroLabel: { fontSize: 15, fontWeight: '700', color: colors.onBrand, opacity: 0.85 },
  heroValue: { fontFamily: fonts.display, fontSize: 48, lineHeight: 56, color: colors.onBrand },
  heroDelta: { fontSize: 15, fontWeight: '700', color: colors.accent },
  cards: { flexDirection: 'row', gap: space.sm },
  card: { flex: 1, backgroundColor: colors.background, borderRadius: radius.lg, padding: space.md, gap: 2 },
  cardValue: { fontSize: 28, fontWeight: '800', color: colors.text },
  cardLabel: { fontSize: 14, fontWeight: '700', color: colors.text },
  cardDelta: { fontSize: 14, fontWeight: '700', color: colors.primary },
  bars: { flexDirection: 'row', alignItems: 'flex-end', gap: space.sm, height: BAR + 44 },
  barCol: { flex: 1, alignItems: 'center', justifyContent: 'flex-end', gap: 4 },
  bar: { alignSelf: 'stretch', borderRadius: 8 },
  barTop: { backgroundColor: colors.accent },
  barRest: { backgroundColor: colors.tint },
  barCount: { fontSize: 13, fontWeight: '700', color: colors.text },
  barDay: { fontSize: 13, color: colors.textMuted },
  barDayTop: { fontWeight: '800', color: colors.text },
  worker: { gap: 4, paddingVertical: space.xs },
  workerTop: { flexDirection: 'row', justifyContent: 'space-between', gap: space.md },
  workerName: { flexShrink: 1, fontSize: 16, fontWeight: '800', color: colors.text },
  workerIncome: { fontSize: 16, fontWeight: '800', color: colors.primary },
  track: { height: 8, borderRadius: 4, backgroundColor: colors.tint, overflow: 'hidden' },
  fill: { height: 8, borderRadius: 4, backgroundColor: colors.primary },
  note: { ...type.muted, textAlign: 'center' },
}));
