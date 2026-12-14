import { useQuery } from '@tanstack/react-query';
import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, Share, StyleSheet, Text, View } from 'react-native';
import { Field } from '../../../src/components/Field';

import { addTimeOff, removeTimeOff } from '../../../src/api/salonAdmin';
import { Menu, MenuRow, Page, Panel } from '../../../src/components/Panel';
import { Button } from '../../../src/components/ui';
import { colors, radius, space, themed, type } from '../../../src/lib/theme';
import { localDateLabel, localTime } from '../../../src/lib/time';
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
    <Panel title={t('setup.timeOff')}>
      {(data ?? []).map((r) => (
        <View key={r.id} style={s.off}>
          <View style={{ flex: 1 }}>
            <Text style={type.strong}>{periodLabel(String(r.period))}</Text>
            {r.note ? <Text style={type.muted}>{r.note}</Text> : null}
          </View>
          <Pressable accessibilityRole="button" hitSlop={8} onPress={async () => { await removeTimeOff(r.id); await refetch(); }}>
            <Text style={s.remove}>{t('setup.removeRow')}</Text>
          </Pressable>
        </View>
      ))}
      <Field label={t('setup.timeOffFrom')} value={from} onChangeText={setFrom} />
      <Field label={t('setup.timeOffTo')} value={to} onChangeText={setTo} />
      <Field label={t('setup.timeOffNote')} value={note} onChangeText={setNote} />
      {error ? <Text style={s.error}>{error}</Text> : null}
      <Button label={t('setup.addTimeOff')} variant="soft" onPress={add} />
    </Panel>
  );
}

// '["2027-01-04 08:00:00+00","2027-01-04 12:00:00+00")' as Sarajevo dates and times.
function periodLabel(period: string): string {
  const ends = period.match(/\d{4}-\d{2}-\d{2}[ T][\d:.]+(Z|[+-]\d{2}(:?\d{2})?)?/g);
  if (!ends || ends.length < 2) return period;
  const [from, to] = ends.map((x) => x.replace(' ', 'T').replace(/([+-]\d{2})$/, '$1:00'));
  const day = localDateLabel(from);
  const end = localDateLabel(to) === day ? localTime(to) : `${localDateLabel(to)} ${localTime(to)}`;
  return `${day} ${localTime(from)} – ${end}`;
}

export default function SetupIndex() {
  const { t } = useTranslation();
  const { salons } = useMode();
  const { salonId, role, ownStaffId, ready } = useSalonRole();
  const salonName = salons.find((x) => x.id === salonId)?.name ?? '';

  const router = useRouter();
  const go = (page: string) => () => router.push(`/(salon)/setup/${page}` as Href);

  if (!ready || !salonId) return <View style={s.blank} />;

  // Hairdressers (non-owners) only manage their own time off.
  if (role !== 'owner') {
    return <Page>{ownStaffId ? <TimeOff staffId={ownStaffId} /> : null}</Page>;
  }

  return (
    <Page>
      <View style={s.hero}>
        <Text style={s.heroName}>{salonName}</Text>
        <Pressable
          accessibilityRole="button"
          style={s.share}
          onPress={() =>
            Share.share({
              message: t('setup.shareMessage', { name: salonName, url: `bookiraj://salon/${salonId}` }),
              url: `bookiraj://salon/${salonId}`,
            })
          }
        >
          <Text style={s.shareText}>{t('setup.share')}</Text>
        </Pressable>
      </View>
      <Menu>
        <MenuRow icon={{ ios: 'storefront', android: 'storefront', web: 'storefront' }} label={t('setup.profile')} onPress={go('profile')} />
        <MenuRow icon={{ ios: 'scissors', android: 'content_cut', web: 'content_cut' }} label={t('setup.services')} onPress={go('services')} />
        <MenuRow icon={{ ios: 'gift', android: 'redeem', web: 'redeem' }} label={t('setup.packages')} onPress={go('packages')} />
        <MenuRow icon={{ ios: 'person.2', android: 'group', web: 'group' }} label={t('setup.staff')} onPress={go('staff')} />
        <MenuRow icon={{ ios: 'clock', android: 'schedule', web: 'schedule' }} label={t('setup.hours')} onPress={go('hours')} />
        <MenuRow icon={{ ios: 'photo', android: 'image', web: 'image' }} label={t('setup.photos')} onPress={go('photos')} />
      </Menu>
      {ownStaffId ? <TimeOff staffId={ownStaffId} /> : null}
    </Page>
  );
}

const s = themed(() => StyleSheet.create({
  blank: { flex: 1, backgroundColor: colors.page },
  hero: { backgroundColor: colors.brand, borderRadius: 28, padding: space.xl, gap: space.lg },
  heroName: { ...type.title, color: colors.onBrand },
  share: { alignSelf: 'flex-start', backgroundColor: colors.accent, borderRadius: radius.pill, minHeight: 44, paddingHorizontal: space.lg, justifyContent: 'center' },
  shareText: { fontWeight: '800', color: colors.onAccent },
  off: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  remove: { ...type.strong, fontSize: 14, color: colors.danger },
  error: { ...type.strong, color: colors.danger },
}));
