import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { createManualBooking } from '../../../src/api/calendar';
import { getSalon } from '../../../src/api/salons';
import { Field } from '../../../src/components/Field';
import { Panel } from '../../../src/components/Panel';
import { ScreenHeader } from '../../../src/components/ScreenHeader';
import { Button, Photo } from '../../../src/components/ui';
import { useMode } from '../../../src/features/mode/useMode';
import { rpcErrorKey } from '../../../src/lib/errors';
import { formatKm } from '../../../src/lib/format';
import { colors, radius, space, themed, type } from '../../../src/lib/theme';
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
  const insets = useSafeAreaInsets();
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

  const toCalendar = () => router.navigate('/(salon)/calendar');
  const header = <ScreenHeader title={t('booking.manualTitle')} background={colors.page} onBack={toCalendar} />;

  const salon = salonQ.data;
  if (salonQ.isError) return <View style={s.screen}>{header}<Text style={s.failed}>{t('setup.loadFailed')}</Text></View>;
  if (!salon || !salonId) return <View style={s.screen}>{header}</View>;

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
    <KeyboardAvoidingView style={s.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      {header}
      <ScrollView keyboardDismissMode="on-drag" contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
        <Text style={type.title}>{localDateLabel(zonedIso(date, '12:00'))}</Text>

        <Panel>
          <Field label={t('booking.clientName')} value={name} onChangeText={setName} autoCapitalize="words" />
          <Field label={t('booking.clientPhone')} value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
        </Panel>

        <Panel title={t('booking.services')}>
          {salon.services.map((sv) => {
            const on = selected.includes(sv.id);
            return (
              <Pressable key={sv.id} accessibilityRole="checkbox" accessibilityState={{ checked: on }} style={[s.option, on && s.on]} onPress={() => toggle(sv.id)}>
                <View style={{ flex: 1 }}>
                  <Text style={type.strong}>{sv.name}</Text>
                  <Text style={type.muted}>{`${formatKm(sv.price)} · ${t('salons.minutes', { count: sv.minutes })}`}</Text>
                </View>
                <View style={[s.check, on && s.checkOn]}>{on ? <Text style={s.tick}>✓</Text> : null}</View>
              </Pressable>
            );
          })}
        </Panel>

        <Panel title={t('booking.staff')}>
          {eligible.length === 0 ? <Text style={type.body}>{t('booking.noStaff')}</Text> : null}
          <View style={s.wrap}>
            {eligible.map((m) => {
              const on = m.id === staffId;
              return (
                <Pressable key={m.id} accessibilityRole="button" accessibilityLabel={m.name} accessibilityState={{ selected: on }} style={s.person} onPress={() => { setError(null); setStaffId(m.id); }}>
                  <View style={[s.ring, on && s.ringOn]}>
                    <Photo uri={m.photoUrl} name={m.name} style={s.face} />
                  </View>
                  <Text style={[type.muted, on && s.picked]}>{m.name}</Text>
                </Pressable>
              );
            })}
          </View>
        </Panel>

        <Panel>
          <Field label={t('booking.time')} value={time} onChangeText={setTime} keyboardType="numbers-and-punctuation" />
        </Panel>
      </ScrollView>

      <View style={[s.bar, { paddingBottom: insets.bottom + space.md }]}>
        {error ? <Text style={s.error}>{error}</Text> : null}
        <Button label={t('booking.save')} disabled={busy} onPress={save} />
      </View>
    </KeyboardAvoidingView>
  );
}

const s = themed(() => StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.page },
  content: { padding: space.lg, gap: space.md },
  failed: { ...type.body, padding: space.lg },
  option: { flexDirection: 'row', alignItems: 'center', gap: space.md, borderWidth: 1.5, borderColor: colors.border, borderRadius: radius.md, padding: space.md },
  on: { borderColor: colors.primary, backgroundColor: colors.surface },
  check: { width: 26, height: 26, borderRadius: 8, borderWidth: 1.5, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
  checkOn: { backgroundColor: colors.accent, borderColor: colors.accent },
  tick: { color: colors.onAccent, fontWeight: '900' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.lg },
  person: { alignItems: 'center', gap: space.xs },
  ring: { borderRadius: 34, borderWidth: 3, borderColor: 'transparent', padding: 2 },
  ringOn: { borderColor: colors.accent },
  face: { width: 56, height: 56, borderRadius: 28 },
  picked: { color: colors.text, fontWeight: '700' },
  bar: { padding: space.lg, gap: space.sm, backgroundColor: colors.background },
  error: { ...type.strong, color: colors.danger, textAlign: 'center' },
}));
