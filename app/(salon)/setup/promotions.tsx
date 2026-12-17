import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';

import { listPromotions, removePromotion, savePromotion, type Promotion } from '../../../src/api/promotions';
import { getSalon } from '../../../src/api/salons';
import { Page, Panel } from '../../../src/components/Panel';
import { Button } from '../../../src/components/ui';
import { useMode } from '../../../src/features/mode/useMode';
import { PromotionCard } from '../../../src/features/salon/PromotionCard';
import { PromotionForm } from '../../../src/features/setup/PromotionForm';
import { todayLocal } from '../../../src/lib/time';
import { colors, space, type, themed } from '../../../src/lib/theme';

export default function Promotions() {
  const { t } = useTranslation();
  const { salonId } = useMode();
  const queryClient = useQueryClient();
  const salonQ = useQuery({ queryKey: ['salon', salonId], queryFn: () => getSalon(salonId!), enabled: !!salonId });
  const promoQ = useQuery({ queryKey: ['promotions', salonId], queryFn: () => listPromotions(salonId!), enabled: !!salonId });
  const [editing, setEditing] = useState<Promotion | 'new' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  if (!salonId) return null;

  const services = salonQ.data?.services ?? [];

  async function run(action: () => Promise<unknown>) {
    setBusy(true);
    setError(null);
    try {
      await action();
      await queryClient.invalidateQueries({ queryKey: ['promotions', salonId] });
      setEditing(null);
    } catch {
      setError(t('errors.unknown'));
    } finally {
      setBusy(false);
    }
  }

  if (editing) {
    const current = editing === 'new' ? undefined : editing;
    return (
      <Page>
        <Panel>
          <PromotionForm
            initial={current}
            services={services}
            busy={busy}
            error={error}
            onSubmit={(p) => run(() => savePromotion(salonId, p))}
            onRemove={current ? () => Alert.alert(t('promotions.removeTitle'), t('promotions.removeBody'), [
              { text: t('bookings.cancelNo'), style: 'cancel' },
              { text: t('promotions.remove'), style: 'destructive', onPress: () => run(() => removePromotion(current.id)) },
            ]) : undefined}
          />
        </Panel>
        <Button label={t('setup.back')} variant="soft" onPress={() => { setEditing(null); setError(null); }} />
      </Page>
    );
  }

  const today = todayLocal();
  return (
    <Page>
      {promoQ.isError ? <Text style={s.error}>{t('promotions.loadFailed')}</Text> : null}
      {promoQ.data && promoQ.data.length === 0 ? <Text style={type.muted}>{t('promotions.none')}</Text> : null}
      {(promoQ.data ?? []).map((p) => (
        <Pressable key={p.id} accessibilityRole="button" onPress={() => setEditing(p)}>
          <View pointerEvents="none">
            <PromotionCard promo={p} today={today} serviceNames={p.serviceIds.flatMap((id) => services.filter((x) => x.id === id).map((x) => x.name))} />
          </View>
        </Pressable>
      ))}
      <Button label={t('promotions.add')} onPress={() => setEditing('new')} />
    </Page>
  );
}

const s = themed(() => StyleSheet.create({
  error: { ...type.strong, color: colors.danger, marginBottom: space.md },
}));
