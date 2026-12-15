import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, radius, space, themed, type } from '../../../src/lib/theme';
import { Field } from '../../../src/components/Field';

import { saveWorkingHours } from '../../../src/api/salonAdmin';
import { Page, Panel } from '../../../src/components/Panel';
import { SaveFooter, SavedToast, useFooterSpace, useUnsavedGuard } from '../../../src/components/SaveForm';
import { Chip } from '../../../src/components/ui';
import { useMode } from '../../../src/features/mode/useMode';
import { useWorkingHours, type HoursRow } from '../../../src/features/setup/queries';
import { useSalonStaff } from '../../../src/features/setup/useSalonRole';

// Remounted (via key) for every hairdresser, so one person's rows can never
// be shown or saved over another's.
type BarState = { dirty: boolean; busy: boolean; error: string | null; savedAt: number | null; disabled: boolean };

function HoursEditor({ staffId, onBar, actions }: { staffId: string; onBar: (b: BarState | null) => void; actions: React.MutableRefObject<{ save: () => void; discard: () => void }> }) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const { data, isSuccess, isError } = useWorkingHours(staffId);
  const [edits, setEdits] = useState<HoursRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [savedAt, setSavedAt] = useState<number | null>(null);
  const rows = edits ?? data ?? [];
  const loaded = isSuccess && !isError;
  const dirty = edits !== null;
  useUnsavedGuard(dirty);

  const change = (fn: (cur: HoursRow[]) => HoursRow[]) => setEdits(fn(rows));
  const edit = (i: number, patch: Partial<HoursRow>) =>
    change((cur) => cur.map((r, idx) => (idx === i ? { ...r, ...patch } : r)));

  async function save() {
    if (!loaded || busy) return;
    setError(null);
    setBusy(true);
    try {
      await saveWorkingHours(staffId, rows);
      await queryClient.invalidateQueries({ queryKey: ['working-hours', staffId] });
      setEdits(null);
      setSavedAt(Date.now());
    } catch (e) {
      setError(e instanceof Error ? e.message : t('errors.unknown'));
    } finally {
      setBusy(false);
    }
  }

  // The bar lives outside the scrolling page, so this editor reports to it.
  actions.current = { save, discard: () => setEdits(null) };
  useEffect(() => {
    onBar({ dirty, busy, error, savedAt, disabled: !loaded });
  }, [dirty, busy, error, savedAt, loaded, onBar]);
  useEffect(() => () => onBar(null), [onBar]);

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
    </>
  );
}

export default function Hours() {
  const { t } = useTranslation();
  const { salonId } = useMode();
  const footerSpace = useFooterSpace();
  const { data: staff } = useSalonStaff(salonId);
  const [staffId, setStaffId] = useState<string | null>(null);
  const current = staffId ?? staff?.[0]?.id ?? null;
  const [bar, setBar] = useState<BarState | null>(null);
  const actions = useRef({ save: () => {}, discard: () => {} });

  // Switching hairdresser drops what was not saved, so ask first.
  function pick(id: string) {
    if (id === current) return;
    if (!bar?.dirty) return setStaffId(id);
    Alert.alert(t('setup.leaveTitle'), t('setup.leaveBody'), [
      { text: t('setup.stay'), style: 'cancel' },
      { text: t('setup.leave'), style: 'destructive', onPress: () => setStaffId(id) },
    ]);
  }

  return (
    <View style={{ flex: 1 }}>
    <Page contentContainerStyle={{ paddingBottom: footerSpace }}>
      <Panel title={t('setup.pickStaff')}>
        <View style={s.chips}>
          {(staff ?? []).map((st) => (
            <Chip key={st.id} label={st.display_name} on={st.id === current} onPress={() => pick(st.id)} />
          ))}
        </View>
      </Panel>
      {current ? <HoursEditor key={current} staffId={current} onBar={setBar} actions={actions} /> : null}
      {bar?.error ? <Text style={s.error}>{bar.error}</Text> : null}
    </Page>
    {bar ? <SaveFooter dirty={bar.dirty} busy={bar.busy} disabled={bar.disabled} onSave={() => actions.current.save()} /> : null}
    <SavedToast savedAt={bar?.savedAt} />
    </View>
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
