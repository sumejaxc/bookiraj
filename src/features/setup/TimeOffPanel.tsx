import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';

import { addTimeOff, listTimeOff, removeTimeOff, REASONS, type Reason, type TimeOff } from '../../api/timeOff';
import { DateField } from '../../components/DateField';
import { Field } from '../../components/Field';
import { Panel } from '../../components/Panel';
import { Button, Chip } from '../../components/ui';
import { colors, radius, space, themed, type } from '../../lib/theme';
import { localDate, localDateLabel, localTime, zonedIso } from '../../lib/time';

const pad = (n: number) => String(n).padStart(2, '0');
// The picker hands back a Date on the phone's clock; its wall-clock parts are what was chosen.
const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const hm = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
const at = (h: number, m = 0) => {
  const d = new Date();
  d.setHours(h, m, 0, 0);
  return d;
};

export function offLabel(o: TimeOff, t: (k: string) => string): string {
  const day = localDateLabel(o.from);
  const endDay = localDateLabel(o.to);
  const wholeDays = localTime(o.from) === '00:00' && localTime(o.to) === '00:00';
  if (wholeDays) {
    // The end is midnight after the last day.
    const last = localDate(new Date(Date.parse(o.to) - 60_000).toISOString());
    return last === localDate(o.from) ? `${day} · ${t('timeOff.allDay')}` : `${day} – ${localDateLabel(`${last}T12:00:00Z`)}`;
  }
  return day === endDay ? `${day}, ${localTime(o.from)} – ${localTime(o.to)}` : `${day} ${localTime(o.from)} – ${endDay} ${localTime(o.to)}`;
}

// When a hairdresser is away: what is planned, and a form to add more. The salon's free times and
// the calendar both follow it.
export function TimeOffPanel({ staffId }: { staffId: string }) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const { data } = useQuery({ queryKey: ['time-off', staffId], queryFn: () => listTimeOff(staffId) });
  const [adding, setAdding] = useState(false);
  const [reason, setReason] = useState<Reason>('vacation');
  const [allDay, setAllDay] = useState(true);
  const [fromDay, setFromDay] = useState(() => new Date());
  const [toDay, setToDay] = useState(() => new Date());
  const [fromTime, setFromTime] = useState(() => at(9));
  const [toTime, setToTime] = useState(() => at(17));
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const refresh = () => Promise.all([
    queryClient.invalidateQueries({ queryKey: ['time-off', staffId] }),
    queryClient.invalidateQueries({ queryKey: ['calendar-off'] }),
    queryClient.invalidateQueries({ queryKey: ['slots'] }),
    queryClient.invalidateQueries({ queryKey: ['free-days'] }),
  ]);

  async function save() {
    setError(null);
    const lastDay = ymd(toDay) < ymd(fromDay) ? ymd(fromDay) : ymd(toDay);
    // Whole days run from midnight to the midnight after the last day.
    const from = zonedIso(ymd(fromDay), allDay ? '00:00' : hm(fromTime));
    const to = allDay ? zonedIso(new Date(Date.parse(`${lastDay}T12:00:00Z`) + 86_400_000).toISOString().slice(0, 10), '00:00') : zonedIso(lastDay, hm(toTime));
    if (!(Date.parse(from) < Date.parse(to))) return setError(t('timeOff.invalid'));
    setBusy(true);
    try {
      await addTimeOff({ staffId, from, to, reason, note });
      setAdding(false);
      setNote('');
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : t('errors.unknown'));
    } finally {
      setBusy(false);
    }
  }

  function ask(o: TimeOff) {
    Alert.alert(t('timeOff.removeTitle'), offLabel(o, t), [
      { text: t('bookings.cancelNo'), style: 'cancel' },
      { text: t('timeOff.remove'), style: 'destructive', onPress: async () => { await removeTimeOff(o.id); await refresh(); } },
    ]);
  }

  return (
    <Panel title={t('timeOff.title')}>
      {(data ?? []).length === 0 && !adding ? <Text style={type.muted}>{t('timeOff.none')}</Text> : null}
      {(data ?? []).map((o) => (
        <Pressable key={o.id} accessibilityRole="button" accessibilityLabel={`${t(`timeOff.${o.reason}`)} ${offLabel(o, t)}`} style={s.row} onPress={() => ask(o)}>
          <View style={[s.mark, o.reason === 'sick' && { backgroundColor: colors.danger }]} />
          <View style={{ flex: 1 }}>
            <Text style={type.strong}>{t(`timeOff.${o.reason}`)}</Text>
            <Text style={type.muted}>{offLabel(o, t)}</Text>
            {o.note ? <Text style={type.muted}>{o.note}</Text> : null}
          </View>
          <Text style={s.remove}>{t('timeOff.remove')}</Text>
        </Pressable>
      ))}

      {adding ? (
        <View style={s.form}>
          <View style={s.chips}>
            {REASONS.map((r) => <Chip key={r} label={t(`timeOff.${r}`)} on={reason === r} onPress={() => setReason(r)} />)}
          </View>
          <View style={s.chips}>
            <Chip label={t('timeOff.allDay')} on={allDay} onPress={() => setAllDay(true)} />
            <Chip label={t('timeOff.someHours')} on={!allDay} onPress={() => setAllDay(false)} />
          </View>
          <View style={s.pair}>
            <DateField label={t('timeOff.from')} mode="date" value={fromDay} onChange={(d) => { setFromDay(d); if (ymd(toDay) < ymd(d)) setToDay(d); }} />
            <DateField label={t('timeOff.to')} mode="date" value={toDay} minimumDate={fromDay} onChange={setToDay} />
          </View>
          {!allDay ? (
            <View style={s.pair}>
              <DateField label={t('timeOff.fromTime')} mode="time" value={fromTime} onChange={setFromTime} />
              <DateField label={t('timeOff.toTime')} mode="time" value={toTime} onChange={setToTime} />
            </View>
          ) : null}
          <Field label={t('timeOff.note')} value={note} onChangeText={setNote} />
          {error ? <Text style={s.error}>{error}</Text> : null}
          <Button label={busy ? t('setup.saving') : t('timeOff.save')} disabled={busy} onPress={save} />
          <Button label={t('bookings.cancelNo')} variant="soft" onPress={() => { setAdding(false); setError(null); }} />
        </View>
      ) : (
        <Button label={t('timeOff.add')} variant="soft" onPress={() => setAdding(true)} />
      )}
    </Panel>
  );
}

const s = themed(() => StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, backgroundColor: colors.page, borderRadius: radius.md, padding: space.md },
  mark: { width: 6, alignSelf: 'stretch', borderRadius: 3, backgroundColor: colors.accent },
  remove: { ...type.strong, fontSize: 14, color: colors.danger },
  form: { gap: space.md },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  pair: { flexDirection: 'row', gap: space.md },
  error: { ...type.strong, color: colors.danger },
}));
