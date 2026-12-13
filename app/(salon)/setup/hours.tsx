import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';

import { saveWorkingHours } from '../../../src/api/salonAdmin';
import { formStyles as s } from '../../../src/features/auth/styles';
import { useMode } from '../../../src/features/mode/useMode';
import { useSalonStaff } from '../../../src/features/setup/useSalonRole';
import { supabase } from '../../../src/lib/supabase';

type Row = { weekday: number; start: string; end: string };

export default function Hours() {
  const { t } = useTranslation();
  const { salonId } = useMode();
  const queryClient = useQueryClient();
  const { data: staff } = useSalonStaff(salonId);
  const [staffId, setStaffId] = useState<string | null>(null);
  const [rows, setRows] = useState<Row[]>([]);
  const [msg, setMsg] = useState<{ text: string; error: boolean } | null>(null);
  const current = staffId ?? staff?.[0]?.id ?? null;

  const { data } = useQuery({
    queryKey: ['working-hours', current],
    enabled: !!current,
    queryFn: async () => {
      const { data: r, error } = await supabase
        .from('working_hours')
        .select('weekday, start_time, end_time')
        .eq('staff_id', current as string)
        .order('weekday')
        .order('start_time');
      if (error) throw error;
      return r.map((x) => ({ weekday: x.weekday, start: x.start_time.slice(0, 5), end: x.end_time.slice(0, 5) }));
    },
  });
  useEffect(() => {
    if (data) setRows(data);
  }, [data]);

  const edit = (i: number, patch: Partial<Row>) =>
    setRows((cur) => cur.map((r, idx) => (idx === i ? { ...r, ...patch } : r)));

  async function save() {
    if (!current) return;
    setMsg(null);
    try {
      await saveWorkingHours(current, rows);
      await queryClient.invalidateQueries({ queryKey: ['working-hours', current] });
      setMsg({ text: t('setup.saved'), error: false });
    } catch (e) {
      setMsg({ text: e instanceof Error ? e.message : t('errors.unknown'), error: true });
    }
  }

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
      {[1, 2, 3, 4, 5, 6, 7].map((wd) => (
        <View key={wd} style={{ gap: 6 }}>
          <Text style={[s.text, { fontWeight: '700' }]}>{t(`setup.weekday${wd}`)}</Text>
          {rows.every((r) => r.weekday !== wd) ? <Text style={{ color: '#666' }}>{t('setup.closed')}</Text> : null}
          {rows.map((r, i) =>
            r.weekday !== wd ? null : (
              <View key={i} style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
                <TextInput style={[s.input, { flex: 1 }]} placeholder={t('setup.from')} value={r.start} onChangeText={(v) => edit(i, { start: v })} />
                <TextInput style={[s.input, { flex: 1 }]} placeholder={t('setup.to')} value={r.end} onChangeText={(v) => edit(i, { end: v })} />
                <Pressable onPress={() => setRows((cur) => cur.filter((_, idx) => idx !== i))}>
                  <Text style={s.link}>{t('setup.removeRow')}</Text>
                </Pressable>
              </View>
            ),
          )}
          <Pressable onPress={() => setRows((cur) => [...cur, { weekday: wd, start: '09:00', end: '17:00' }])}>
            <Text style={s.link}>{t('setup.addRow')}</Text>
          </Pressable>
        </View>
      ))}
      {msg ? <Text style={msg.error ? s.error : s.text}>{msg.text}</Text> : null}
      <Pressable style={s.button} onPress={save}>
        <Text style={s.buttonText}>{t('setup.save')}</Text>
      </Pressable>
    </ScrollView>
  );
}
