import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, radius, space, themed, type } from '../../../src/lib/theme';
import { Field } from '../../../src/components/Field';

import { saveWorkingHours } from '../../../src/api/salonAdmin';
import { Page, Panel } from '../../../src/components/Panel';
import { Button, Chip } from '../../../src/components/ui';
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
        <View key={wd} style={s.day}>
          <View style={s.dayHead}>
            <Text style={s.dayName}>{t(`setup.weekday${wd}`)}</Text>
            {loaded && rows.every((r) => r.weekday !== wd) ? <Text style={type.muted}>{t('setup.closed')}</Text> : null}
            {loaded ? (
              <Pressable accessibilityRole="button" hitSlop={8} onPress={() => change((cur) => [...cur, { weekday: wd, start: '09:00', end: '17:00' }])}>
                <Text style={s.addRow}>{`+ ${t('setup.addRow')}`}</Text>
              </Pressable>
            ) : null}
          </View>
          {rows.map((r, i) =>
            r.weekday !== wd ? null : (
              <View key={i} style={s.range}>
                <Field containerStyle={{ flex: 1 }} label={t('setup.from')} value={r.start} onChangeText={(v) => edit(i, { start: v })} />
                <Field containerStyle={{ flex: 1 }} label={t('setup.to')} value={r.end} onChangeText={(v) => edit(i, { end: v })} />
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t('setup.removeRow')}
                  style={s.remove}
                  onPress={() => change((cur) => cur.filter((_, idx) => idx !== i))}
                >
                  <Text style={s.removeText}>✕</Text>
                </Pressable>
              </View>
            ),
          )}
        </View>
      ))}
      {msg ? <Text style={msg.error ? s.error : s.saved}>{msg.text}</Text> : null}
      <Button label={t('setup.save')} onPress={save} disabled={!loaded} />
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
    <Page>
      <Panel title={t('setup.pickStaff')}>
        <View style={s.chips}>
          {(staff ?? []).map((st) => (
            <Chip key={st.id} label={st.display_name} on={st.id === current} onPress={() => setStaffId(st.id)} />
          ))}
        </View>
      </Panel>
      {current ? <HoursEditor key={current} staffId={current} /> : null}
    </Page>
  );
}

const s = themed(() => StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  day: { backgroundColor: colors.background, borderRadius: radius.lg, padding: space.lg, gap: space.md },
  dayHead: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  dayName: { ...type.heading, fontSize: 17, flex: 1 },
  addRow: { ...type.strong, fontSize: 14, color: colors.primary },
  range: { flexDirection: 'row', gap: space.sm, alignItems: 'flex-end' },
  remove: { width: 44, height: 50, alignItems: 'center', justifyContent: 'center' },
  removeText: { fontSize: 18, color: colors.danger },
  error: { ...type.strong, color: colors.danger },
  saved: type.strong,
}));
