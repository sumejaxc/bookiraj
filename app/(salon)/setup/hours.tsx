import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { colors } from '../../../src/lib/theme';
import { Field } from '../../../src/components/Field';

import { saveWorkingHours } from '../../../src/api/salonAdmin';
import { formStyles as s } from '../../../src/features/auth/styles';
import { useMode } from '../../../src/features/mode/useMode';
import { useWorkingHours, type HoursRow } from '../../../src/features/setup/queries';
import { useSalonStaff } from '../../../src/features/setup/useSalonRole';

// Remounted (via key) for every hairdresser, so one person's rows can never
// be shown or saved over another's.
function HoursEditor({ staffId }: { staffId: string }) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const { data, isSuccess, isError } = useWorkingHours(staffId);
  const [edits, setEdits] = useState<HoursRow[] | null>(null);
  const [msg, setMsg] = useState<{ text: string; error: boolean } | null>(null);
  const rows = edits ?? data ?? [];
  const loaded = isSuccess && !isError;

  const change = (fn: (cur: HoursRow[]) => HoursRow[]) => setEdits(fn(rows));
  const edit = (i: number, patch: Partial<HoursRow>) =>
    change((cur) => cur.map((r, idx) => (idx === i ? { ...r, ...patch } : r)));

  async function save() {
    if (!loaded) return;
    setMsg(null);
    try {
      await saveWorkingHours(staffId, rows);
      await queryClient.invalidateQueries({ queryKey: ['working-hours', staffId] });
      setEdits(null);
      setMsg({ text: t('setup.saved'), error: false });
    } catch (e) {
      setMsg({ text: e instanceof Error ? e.message : t('errors.unknown'), error: true });
    }
  }

  return (
    <>
      {isError ? <Text style={s.error}>{t('setup.loadFailed')}</Text> : null}
      {[1, 2, 3, 4, 5, 6, 7].map((wd) => (
        <View key={wd} style={{ gap: 6 }}>
          <Text style={[s.text, { fontWeight: '700' }]}>{t(`setup.weekday${wd}`)}</Text>
          {loaded && rows.every((r) => r.weekday !== wd) ? (
            <Text style={{ color: colors.textMuted }}>{t('setup.closed')}</Text>
          ) : null}
          {rows.map((r, i) =>
            r.weekday !== wd ? null : (
              <View key={i} style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
                <Field containerStyle={{ flex: 1 }} label={t('setup.from')} value={r.start} onChangeText={(v) => edit(i, { start: v })} />
                <Field containerStyle={{ flex: 1 }} label={t('setup.to')} value={r.end} onChangeText={(v) => edit(i, { end: v })} />
                <Pressable onPress={() => change((cur) => cur.filter((_, idx) => idx !== i))}>
                  <Text style={s.link}>{t('setup.removeRow')}</Text>
                </Pressable>
              </View>
            ),
          )}
          {loaded ? (
            <Pressable onPress={() => change((cur) => [...cur, { weekday: wd, start: '09:00', end: '17:00' }])}>
              <Text style={s.link}>{t('setup.addRow')}</Text>
            </Pressable>
          ) : null}
        </View>
      ))}
      {msg ? <Text style={msg.error ? s.error : s.text}>{msg.text}</Text> : null}
      <Pressable accessibilityRole="button" style={[s.button, !loaded && { opacity: 0.5 }]} onPress={save} disabled={!loaded}>
        <Text style={s.buttonText}>{t('setup.save')}</Text>
      </Pressable>
    </>
  );
}

export default function Hours() {
  const { t } = useTranslation();
  const { salonId } = useMode();
  const { data: staff } = useSalonStaff(salonId);
  const [staffId, setStaffId] = useState<string | null>(null);
  const current = staffId ?? staff?.[0]?.id ?? null;

  return (
    <ScrollView contentContainerStyle={{ padding: 24, gap: 12 }}>
      <Text style={s.text}>{t('setup.pickStaff')}</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
        {(staff ?? []).map((st) => (
          <Pressable key={st.id} onPress={() => setStaffId(st.id)}>
            <Text style={[s.text, st.id === current && { fontWeight: '700' }]}>{st.display_name}</Text>
          </Pressable>
        ))}
      </View>
      {current ? <HoursEditor key={current} staffId={current} /> : null}
    </ScrollView>
  );
}
