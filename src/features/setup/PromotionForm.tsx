import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Switch, Text, View } from 'react-native';

import { validatePromotion, type Promotion, type PromotionInput, type PromotionKind } from '../../api/promotions';
import { DateField } from '../../components/DateField';
import { Field } from '../../components/Field';
import { Button, Chip } from '../../components/ui';
import { formatKm } from '../../lib/format';
import { colors, radius, space, type, themed } from '../../lib/theme';

const pad = (n: number) => String(n).padStart(2, '0');
const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const hm = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
const toDate = (day: string) => { const [y, m, d] = day.split('-').map(Number); return new Date(y, m - 1, d); };
const toTime = (v: string) => { const [h, m] = v.split(':').map(Number); const d = new Date(); d.setHours(h, m, 0, 0); return d; };

type Props = {
  initial?: Promotion;
  services: { id: string; name: string; price: number }[];
  busy?: boolean;
  error?: string | null;
  onSubmit: (p: PromotionInput) => void;
  onRemove?: () => void;
};

const PERCENTS = [10, 15, 20, 25, 30, 40, 50];

export function PromotionForm({ initial, services, busy, error, onSubmit, onRemove }: Props) {
  const { t } = useTranslation();
  const [kind, setKind] = useState<PromotionKind>(initial?.kind ?? 'discount');
  const [name, setName] = useState(initial?.name ?? '');
  const [percent, setPercent] = useState(String(initial?.percent ?? 20));
  const [from, setFrom] = useState(() => (initial ? toDate(initial.startsOn) : new Date()));
  const [to, setTo] = useState(() => (initial ? toDate(initial.endsOn) : new Date(Date.now() + 14 * 86_400_000)));
  const [days, setDays] = useState<number[]>(initial?.weekdays ?? []);
  const [windowOn, setWindowOn] = useState(!!initial?.fromTime);
  const [fromTime, setFromTime] = useState(() => toTime(initial?.fromTime ?? '09:00'));
  const [toTimeV, setToTimeV] = useState(() => toTime(initial?.toTime ?? '12:00'));
  const [places, setPlaces] = useState(String(initial?.maxUses ?? 5));
  const [serviceIds, setServiceIds] = useState<string[]>(initial?.serviceIds ?? []);
  const [problem, setProblem] = useState<string | null>(null);

  function save() {
    const input: PromotionInput = {
      id: initial?.id,
      kind,
      name: name.trim(),
      percent: Math.round(Number(percent.replace(',', '.'))) || 0,
      startsOn: ymd(from),
      endsOn: ymd(to),
      weekdays: days.length ? days : null,
      fromTime: windowOn ? hm(fromTime) : null,
      toTime: windowOn ? hm(toTimeV) : null,
      maxUses: kind === 'exclusive' ? Math.round(Number(places)) || null : null,
      serviceIds,
    };
    const bad = validatePromotion(input);
    setProblem(bad);
    if (!bad) onSubmit(input);
  }

  const first = serviceIds.length === 1 ? services.find((x) => x.id === serviceIds[0]) : null;
  const pct = Number(percent) || 0;

  return (
    <View style={{ gap: space.lg }}>
      <View style={s.kinds}>
        {(['discount', 'exclusive'] as const).map((k) => (
          <Chip key={k} label={t(`promotions.${k}`)} on={kind === k} onPress={() => setKind(k)} raised />
        ))}
      </View>
      <Text style={type.muted}>{t(kind === 'discount' ? 'promotions.discountHint' : 'promotions.exclusiveHint')}</Text>

      <Field label={t('promotions.name')} value={name} onChangeText={setName} placeholder={t('promotions.namePlaceholder')} maxLength={60} />

      <Text style={type.strong}>{t('promotions.percent')}</Text>
      <View style={s.wrap}>
        {PERCENTS.map((p) => <Chip key={p} label={`${p}%`} on={Number(percent) === p} onPress={() => setPercent(String(p))} />)}
      </View>
      <Field label={t('promotions.percent')} value={percent} keyboardType="number-pad" onChangeText={setPercent} maxLength={2} />
      {first && pct >= 5 && pct <= 90 ? <Text style={type.muted}>{`${formatKm(first.price)} → ${formatKm(Math.round(first.price * (100 - pct)) / 100)}`}</Text> : null}

      <View style={s.dates}>
        <DateField label={t('promotions.from')} mode="date" value={from} onChange={(d) => { setFrom(d); if (ymd(to) < ymd(d)) setTo(d); }} />
        <DateField label={t('promotions.to')} mode="date" value={to} minimumDate={from} onChange={setTo} />
      </View>

      <Text style={type.strong}>{t('promotions.days')}</Text>
      <View style={s.wrap}>
        {[1, 2, 3, 4, 5, 6, 7].map((d) => (
          <Chip key={d} label={t(`booking.weekdayShort${d}`)} on={days.includes(d)} onPress={() => setDays(days.includes(d) ? days.filter((x) => x !== d) : [...days, d])} />
        ))}
      </View>
      <Text style={type.muted}>{t('promotions.daysHint')}</Text>

      <View style={s.switchRow}>
        <Text style={[type.strong, { flex: 1 }]}>{t('promotions.timeWindow')}</Text>
        <Switch value={windowOn} onValueChange={setWindowOn} />
      </View>
      {windowOn ? (
        <View style={s.dates}>
          <DateField label={t('promotions.timeFrom')} mode="time" value={fromTime} onChange={setFromTime} />
          <DateField label={t('promotions.timeTo')} mode="time" value={toTimeV} onChange={setToTimeV} />
        </View>
      ) : null}

      {kind === 'exclusive' ? (
        <>
          <Field label={t('promotions.places')} value={places} keyboardType="number-pad" onChangeText={setPlaces} maxLength={4} />
          <Text style={type.muted}>{t('promotions.placesHint')}</Text>
        </>
      ) : null}

      <Text style={type.strong}>{t('promotions.services')}</Text>
      <View style={s.wrap}>
        {services.map((sv) => {
          const on = serviceIds.includes(sv.id);
          return <Chip key={sv.id} label={sv.name} on={on} onPress={() => setServiceIds(on ? serviceIds.filter((x) => x !== sv.id) : [...serviceIds, sv.id])} />;
        })}
      </View>
      <Text style={type.muted}>{t('promotions.servicesHint')}</Text>
      <Text style={type.muted}>{t('promotions.notCombined')}</Text>

      {problem || error ? <Text style={s.error}>{problem ? t(`promotions.err${problem[0].toUpperCase()}${problem.slice(1)}`) : error}</Text> : null}
      <Button label={t('promotions.save')} disabled={busy} onPress={save} />
      {onRemove ? <Button label={t('promotions.remove')} variant="soft" disabled={busy} onPress={onRemove} /> : null}
    </View>
  );
}

const s = themed(() => StyleSheet.create({
  kinds: { flexDirection: 'row', gap: space.sm },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  dates: { flexDirection: 'row', gap: space.md },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, backgroundColor: colors.page, borderRadius: radius.md, padding: space.md },
  error: { ...type.strong, color: colors.danger },
}));
