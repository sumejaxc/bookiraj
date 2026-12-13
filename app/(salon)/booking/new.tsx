import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { createManualBooking } from '../../../src/api/calendar';
import { getSalon } from '../../../src/api/salons';
import { Field } from '../../../src/components/Field';
import { useMode } from '../../../src/features/mode/useMode';
import { rpcErrorKey } from '../../../src/lib/errors';
import { formatKm } from '../../../src/lib/format';
import { colors } from '../../../src/lib/theme';
import { fromMinutes, localDateLabel, todayLocal, zonedIso } from '../../../src/lib/time';

// date 'YYYY-MM-DD' and time 'HH:mm' are Sarajevo wall clock; `at` is a per-open
// nonce so each open starts a fresh form even on a still-mounted hidden tab.
type Params = { date?: string; time?: string; staffId?: string; at?: string };

export default function NewBooking() {
  const params = useLocalSearchParams<Params>();
  return <NewBookingForm key={[params.date, params.time, params.staffId, params.at].join('|')} {...params} />;
}

// 'H:mm', 'HH:mm' or 'HH.mm' → 'HH:mm', or null.
function parseTime(v: string): string | null {
  const m = /^(\d{1,2})[:.](\d{2})$/.exec(v.trim());
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  return h < 24 && min < 60 ? fromMinutes(h * 60 + min) : null;
}

function NewBookingForm({ date: dateParam, time: timeParam, staffId: staffParam }: Params) {
  const { t } = useTranslation();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { salonId } = useMode();
  const salonQ = useQuery({ queryKey: ['salon', salonId], queryFn: () => getSalon(salonId!), enabled: !!salonId });

  const [date] = useState(dateParam ?? todayLocal());
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [selected, setSelected] = useState<string[]>([]);
  const [staffId, setStaffId] = useState<string | null>(staffParam ?? null);
  const [time, setTime] = useState(timeParam ?? '');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const salon = salonQ.data;
  if (salonQ.isError) return <View style={s.screen}><Text style={s.error}>{t('setup.loadFailed')}</Text></View>;
  if (!salon || !salonId) return <View style={s.screen} />;

  const chosen = salon.services.filter((sv) => selected.includes(sv.id));
  const eligible = salon.staff.filter((m) => chosen.every((sv) => m.serviceIds.includes(sv.id)));
  const staffValid = eligible.some((m) => m.id === staffId);

  function toggle(id: string) {
    setError(null);
    setSelected((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]));
  }

  async function save() {
    const hm = parseTime(time);
    const problem = !name.trim()
      ? 'booking.nameRequired'
      : !phone.trim()
        ? 'booking.phoneRequired'
        : chosen.length === 0
          ? 'booking.servicesRequired'
          : !staffValid
            ? 'booking.staffRequired'
            : !hm
              ? 'booking.timeInvalid'
              : null;
    if (problem) {
      setError(t(problem));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await createManualBooking({
        salonId: salonId!,
        staffId: staffId!,
        serviceIds: chosen.map((sv) => sv.id),
        startsAt: zonedIso(date, hm!),
        clientName: name.trim(),
        clientPhone: phone.trim(),
      });
      queryClient.invalidateQueries({ queryKey: ['calendar'] });
      router.navigate('/(salon)/calendar');
    } catch (e) {
      setError(t(`errors.${rpcErrorKey(e)}`));
    } finally {
      setBusy(false);
    }
  }

  return (
    <ScrollView contentContainerStyle={s.screen} keyboardShouldPersistTaps="handled">
      <Text style={s.title}>{t('booking.manualTitle')}</Text>
      <Text style={s.text}>{`${t('booking.date')}: ${localDateLabel(zonedIso(date, '12:00'))}`}</Text>
      <Field label={t('booking.clientName')} value={name} onChangeText={setName} autoCapitalize="words" />
      <Field label={t('booking.clientPhone')} value={phone} onChangeText={setPhone} keyboardType="phone-pad" />

      <Text style={s.heading}>{t('booking.services')}</Text>
      {salon.services.map((sv) => {
        const on = selected.includes(sv.id);
        return (
          <Pressable key={sv.id} accessibilityRole="checkbox" accessibilityState={{ checked: on }} style={[s.option, on && s.on]} onPress={() => toggle(sv.id)}>
            <Text style={[s.bold, on && s.onText]}>{sv.name}</Text>
            <Text style={on ? s.onText : s.text}>{`${formatKm(sv.price)} · ${t('salons.minutes', { count: sv.minutes })}`}</Text>
          </Pressable>
        );
      })}

      <Text style={s.heading}>{t('booking.staff')}</Text>
      {eligible.length === 0 ? <Text style={s.text}>{t('booking.noStaff')}</Text> : null}
      <View style={s.wrap}>
        {eligible.map((m) => {
          const on = m.id === staffId;
          return (
            <Pressable key={m.id} accessibilityRole="button" accessibilityState={{ selected: on }} style={[s.chip, on && s.on]} onPress={() => { setError(null); setStaffId(m.id); }}>
              <Text style={[s.bold, on && s.onText]}>{m.name}</Text>
            </Pressable>
          );
        })}
      </View>

      <Field label={t('booking.time')} value={time} onChangeText={setTime} keyboardType="numbers-and-punctuation" />

      {error ? <Text style={s.error}>{error}</Text> : null}
      <Pressable style={[s.button, busy && s.disabled]} disabled={busy} onPress={save}>
        <Text style={s.buttonText}>{t('booking.save')}</Text>
      </Pressable>
      <Pressable onPress={() => router.navigate('/(salon)/calendar')}>
        <Text style={s.link}>{t('calendar.backToCalendar')}</Text>
      </Pressable>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  screen: { padding: 16, gap: 10, backgroundColor: colors.background, flexGrow: 1 },
  title: { fontSize: 22, fontWeight: '700', color: colors.text },
  heading: { fontSize: 18, fontWeight: '600', color: colors.text, marginTop: 4 },
  text: { color: colors.text },
  bold: { color: colors.text, fontWeight: '600' },
  error: { color: colors.danger, fontWeight: '600' },
  link: { color: colors.primary, fontWeight: '600', paddingVertical: 8 },
  option: { borderWidth: 1, borderColor: colors.border, borderRadius: 8, padding: 12, gap: 2 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { borderWidth: 1, borderColor: colors.border, borderRadius: 8, paddingVertical: 10, paddingHorizontal: 14 },
  on: { backgroundColor: colors.primary, borderColor: colors.primary },
  onText: { color: '#fff' },
  button: { backgroundColor: colors.primary, borderRadius: 8, padding: 14, alignItems: 'center' },
  buttonText: { color: '#fff', fontWeight: '600' },
  disabled: { opacity: 0.5 },
});
