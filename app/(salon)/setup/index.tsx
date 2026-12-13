import { useQuery } from '@tanstack/react-query';
import { Link, type Href } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, Share, Text, TextInput, View } from 'react-native';

import { addTimeOff, removeTimeOff } from '../../../src/api/salonAdmin';
import { formStyles as s } from '../../../src/features/auth/styles';
import { useSalonRole } from '../../../src/features/setup/useSalonRole';
import { supabase } from '../../../src/lib/supabase';
import { useMode } from '../../../src/features/mode/useMode';
import { parseLocalDateTime } from '../../../src/features/setup/localTime';

function TimeOff({ staffId }: { staffId: string }) {
  const { t } = useTranslation();
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const { data, refetch } = useQuery({
    queryKey: ['time-off', staffId],
    queryFn: async () => {
      const { data: rows, error: e } = await supabase
        .from('time_off')
        .select('id, period, note')
        .eq('staff_id', staffId)
        .order('period');
      if (e) throw e;
      return rows;
    },
  });

  async function add() {
    setError(null);
    const f = parseLocalDateTime(from);
    const tt = parseLocalDateTime(to);
    if (!f || !tt) return setError(t('setup.timeOffInvalid'));
    try {
      await addTimeOff(staffId, f, tt, note);
      setFrom('');
      setTo('');
      setNote('');
      await refetch();
    } catch (e) {
      setError(e instanceof Error ? e.message : t('errors.unknown'));
    }
  }

  return (
    <View style={{ gap: 8 }}>
      <Text style={[s.text, { fontWeight: '700' }]}>{t('setup.timeOff')}</Text>
      {(data ?? []).map((r) => (
        <Pressable key={r.id} onPress={async () => { await removeTimeOff(r.id); await refetch(); }}>
          <Text style={s.text}>
            {String(r.period)} {r.note ?? ''} ({t('setup.removeRow')})
          </Text>
        </Pressable>
      ))}
      <TextInput style={s.input} placeholder={t('setup.timeOffFrom')} value={from} onChangeText={setFrom} />
      <TextInput style={s.input} placeholder={t('setup.timeOffTo')} value={to} onChangeText={setTo} />
      <TextInput style={s.input} placeholder={t('setup.timeOffNote')} value={note} onChangeText={setNote} />
      {error ? <Text style={s.error}>{error}</Text> : null}
      <Pressable style={s.button} onPress={add}>
        <Text style={s.buttonText}>{t('setup.addTimeOff')}</Text>
      </Pressable>
    </View>
  );
}

export default function SetupIndex() {
  const { t } = useTranslation();
  const { salons } = useMode();
  const { salonId, role, ownStaffId, ready } = useSalonRole();
  const salonName = salons.find((x) => x.id === salonId)?.name ?? '';

  if (!ready || !salonId) return <View style={s.screen} />;

  // Hairdressers (non-owners) only manage their own time off.
  if (role !== 'owner') {
    return (
      <ScrollView contentContainerStyle={{ padding: 24, gap: 12 }}>
        {ownStaffId ? <TimeOff staffId={ownStaffId} /> : null}
      </ScrollView>
    );
  }

  return (
    <ScrollView contentContainerStyle={{ padding: 24, gap: 12 }}>
      <Link href={"/(salon)/setup/profile" as Href} style={s.link}>{t('setup.profile')}</Link>
      <Link href={"/(salon)/setup/services" as Href} style={s.link}>{t('setup.services')}</Link>
      <Link href={"/(salon)/setup/staff" as Href} style={s.link}>{t('setup.staff')}</Link>
      <Link href={"/(salon)/setup/hours" as Href} style={s.link}>{t('setup.hours')}</Link>
      <Link href={"/(salon)/setup/photos" as Href} style={s.link}>{t('setup.photos')}</Link>
      <Pressable
        style={s.button}
        onPress={() =>
          Share.share({
            message: t('setup.shareMessage', { name: salonName, url: `bookiraj://salon/${salonId}` }),
            url: `bookiraj://salon/${salonId}`,
          })
        }
      >
        <Text style={s.buttonText}>{t('setup.share')}</Text>
      </Pressable>
      {ownStaffId ? <TimeOff staffId={ownStaffId} /> : null}
    </ScrollView>
  );
}
