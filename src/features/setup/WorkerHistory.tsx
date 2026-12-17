import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { staffHistory } from '../../api/staffHistory';
import { Panel } from '../../components/Panel';
import { Button } from '../../components/ui';
import { formatKm } from '../../lib/format';
import { colors, space, themed, type } from '../../lib/theme';
import { localDateLabel, localTime } from '../../lib/time';

// What one hairdresser has done so far. Shown to the owner only.
export function WorkerHistory({ salonId, staffId }: { salonId: string; staffId: string }) {
  const { t } = useTranslation();
  const router = useRouter();
  const [shown, setShown] = useState(20);
  const q = useQuery({ queryKey: ['staff-history', salonId, staffId], queryFn: () => staffHistory(salonId, staffId) });
  const visits = q.data ?? [];
  const kept = visits.filter((v) => !v.noShow);
  const income = kept.reduce((n, v) => n + v.price, 0);

  return (
    <Panel title={t('setup.workerHistory')}>
      <Text style={type.muted}>{t('setup.workerHistoryHint')}</Text>
      {q.isError ? <Text style={s.error}>{t('setup.loadFailed')}</Text> : null}
      {q.data && visits.length === 0 ? <Text style={type.muted}>{t('setup.workerNoHistory')}</Text> : null}
      {visits.length ? (
        <View style={s.stats}>
          <View style={s.stat}>
            <Text style={s.statValue}>{kept.length}</Text>
            <Text style={type.muted}>{t('setup.workerDone')}</Text>
          </View>
          <View style={s.stat}>
            <Text style={s.statValue} numberOfLines={1} adjustsFontSizeToFit>{formatKm(income)}</Text>
            <Text style={type.muted}>{t('setup.workerIncome')}</Text>
          </View>
        </View>
      ) : null}
      {visits.slice(0, shown).map((v) => (
        <Pressable key={v.id} accessibilityRole="button" style={s.row} onPress={() => router.push({ pathname: '/(salon)/booking/[id]', params: { id: v.id } })}>
          <View style={s.when}>
            <Text style={s.date} numberOfLines={1} adjustsFontSizeToFit>{localDateLabel(v.startsAt)}</Text>
            <Text style={s.time}>{localTime(v.startsAt)}</Text>
          </View>
          <View style={s.what}>
            <Text style={s.client} numberOfLines={1}>{v.clientName}</Text>
            <Text style={type.muted} numberOfLines={1}>{v.services.join(', ') || '—'}</Text>
          </View>
          {v.noShow ? <Text style={s.chip}>{t('calendar.noShow')}</Text> : <Text style={s.price}>{formatKm(v.price)}</Text>}
        </Pressable>
      ))}
      {visits.length > shown ? <Button label={t('setup.showMore')} variant="soft" onPress={() => setShown((n) => n + 20)} /> : null}
    </Panel>
  );
}

const s = themed(() => StyleSheet.create({
  error: { ...type.strong, color: colors.danger },
  stats: { flexDirection: 'row', gap: space.sm },
  stat: { flex: 1, backgroundColor: colors.page, borderRadius: 14, paddingVertical: space.md, alignItems: 'center', gap: 2 },
  statValue: { fontSize: 20, fontWeight: '800', color: colors.text },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.sm },
  when: { width: 108 },
  date: { fontSize: 15, fontWeight: '800', color: colors.text },
  time: { fontSize: 14, color: colors.textMuted },
  what: { flex: 1, gap: 1 },
  client: { fontSize: 15, fontWeight: '600', color: colors.text },
  price: { fontSize: 15, fontWeight: '800', color: colors.primary },
  chip: { overflow: 'hidden', borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3, backgroundColor: colors.danger, color: '#fff', fontSize: 13, fontWeight: '700' },
}));
