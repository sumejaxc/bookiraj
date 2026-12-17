import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { getPriceMode, saveService, setPriceMode, type PriceMode, type ServiceInput } from '../../../src/api/salonAdmin';
import { Page, Panel } from '../../../src/components/Panel';
import { Button, Chip } from '../../../src/components/ui';
import { colors, fonts, radius, space, themed, type } from '../../../src/lib/theme';
import { useMode } from '../../../src/features/mode/useMode';
import { ServiceForm } from '../../../src/features/setup/ServiceForm';
import { useSalonStaff } from '../../../src/features/setup/useSalonRole';
import { formatKm } from '../../../src/lib/format';
import { groupServices } from '../../../src/lib/serviceGroups';
import { supabase } from '../../../src/lib/supabase';

export default function Services() {
  const { t } = useTranslation();
  const { salonId } = useMode();
  const queryClient = useQueryClient();
  const { data: staff } = useSalonStaff(salonId);
  const [editing, setEditing] = useState<Partial<ServiceInput> | 'new' | null>(null);
  const [error, setError] = useState<string | null>(null);

  const { data: services } = useQuery({
    queryKey: ['salon-services', salonId],
    enabled: !!salonId,
    queryFn: async () => {
      const { data, error: e } = await supabase
        .from('services')
        .select('*, staff_services(staff_id, price)')
        .eq('salon_id', salonId as string)
        .eq('active', true)
        .order('name');
      if (e) throw e;
      return data;
    },
  });

  const modeQ = useQuery({ queryKey: ['price-mode', salonId], enabled: !!salonId, queryFn: () => getPriceMode(salonId as string) });
  const mode = modeQ.data ?? 'salon';

  async function chooseMode(next: PriceMode) {
    if (next === mode) return;
    setError(null);
    try {
      await setPriceMode(salonId as string, next);
      await queryClient.invalidateQueries({ queryKey: ['price-mode', salonId] });
      await queryClient.invalidateQueries({ queryKey: ['salon', salonId] });
    } catch (e) {
      setError(e instanceof Error ? e.message : t('errors.unknown'));
    }
  }

  async function submit(input: ServiceInput) {
    setError(null);
    try {
      await saveService(input);
      await queryClient.invalidateQueries({ queryKey: ['salon-services', salonId] });
      setEditing(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : t('errors.unknown'));
    }
  }

  if (!salonId) return null;
  const staffList = (staff ?? []).map((x) => ({ id: x.id, displayName: x.display_name }));

  if (editing) {
    return (
      <Page>
        <Panel>
          <ServiceForm
            key={editing === 'new' ? 'new' : (editing.id ?? 'new')}
            salonId={salonId}
            staff={staffList}
            perWorker={mode === 'worker'}
            initial={editing === 'new' ? undefined : editing}
            categories={[...new Set((services ?? []).flatMap((x) => (x.category ? [x.category] : [])))].sort((a, b) => a.localeCompare(b))}
            onSubmit={submit}
            error={error}
          />
        </Panel>
        <Button label={t('setup.back')} variant="soft" onPress={() => { setEditing(null); setError(null); }} />
      </Page>
    );
  }

  return (
    <Page>
      <View style={s.mode}>
        <Text style={type.strong}>{t('priceMode.title')}</Text>
        <View style={s.modeRow}>
          <Chip raised label={t('priceMode.salon')} on={mode === 'salon'} onPress={() => chooseMode('salon')} />
          <Chip raised label={t('priceMode.worker')} on={mode === 'worker'} onPress={() => chooseMode('worker')} />
        </View>
        <Text style={type.muted}>{t(mode === 'worker' ? 'priceMode.workerHint' : 'priceMode.salonHint')}</Text>
      </View>
      {error ? <Text style={s.error}>{error}</Text> : null}
      {(services ?? []).length === 0 ? <Text style={s.empty}>{t('setup.noServices')}</Text> : null}
      {groupServices(services ?? []).map((g) => (
        <View key={g.key} style={{ gap: space.sm }}>
          <Text style={s.group}>{g.kind === 'featured' ? `★ ${t('serviceGroups.featured')}` : g.kind === 'rest' ? t('serviceGroups.rest') : g.title}</Text>
          {g.items.map((sv) => (
            <Pressable
              key={sv.id}
              accessibilityRole="button"
              style={s.card}
              onPress={() =>
                setEditing({
                  id: sv.id,
                  salonId,
                  name: sv.name,
                  price: Number(sv.price),
                  workMinutes: sv.work_minutes,
                  waitMinutes: sv.wait_minutes,
                  finishMinutes: sv.finish_minutes,
                  cleanupMinutes: sv.cleanup_minutes,
                  color: sv.color,
                  staffIds: sv.staff_services.map((r) => r.staff_id),
                  staffPrices: Object.fromEntries(sv.staff_services.map((r) => [r.staff_id, r.price === null ? null : Number(r.price)])),
                  category: sv.category,
                  featured: sv.featured,
                })
              }
            >
              <View style={{ flex: 1 }}>
                <Text style={type.heading}>{sv.name}</Text>
                <Text style={type.muted}>{t('salons.minutes', { count: sv.work_minutes + sv.wait_minutes + sv.finish_minutes })}</Text>
              </View>
              <Text style={s.price}>{formatKm(Number(sv.price))}</Text>
            </Pressable>
          ))}
        </View>
      ))}
      <Button label={t('setup.addService')} onPress={() => setEditing('new')} />
    </Page>
  );
}

const s = themed(() => StyleSheet.create({
  empty: { ...type.body, textAlign: 'center', paddingVertical: space.lg },
  mode: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: space.lg, gap: space.sm },
  modeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  error: { ...type.strong, color: colors.danger },
  group: { fontSize: 15, fontWeight: '800', color: colors.primary, marginTop: space.sm },
  card: { flexDirection: 'row', alignItems: 'center', gap: space.md, backgroundColor: colors.background, borderRadius: radius.lg, padding: space.lg },
  price: { fontFamily: fonts.display, fontSize: 20, color: colors.text },
}));
