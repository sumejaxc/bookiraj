import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { removePackage, savePackage } from '../../../src/api/salonAdmin';
import { getSalon, type Package } from '../../../src/api/salons';
import { Field } from '../../../src/components/Field';
import { Page, Panel } from '../../../src/components/Panel';
import { Button, Chip } from '../../../src/components/ui';
import { useMode } from '../../../src/features/mode/useMode';
import { formatKm } from '../../../src/lib/format';
import { colors, radius, space, type, themed } from '../../../src/lib/theme';

type Draft = { id?: string; name: string; description: string; price: string; serviceIds: string[] };

const EMPTY: Draft = { name: '', description: '', price: '', serviceIds: [] };

export default function Packages() {
  const { t } = useTranslation();
  const { salonId } = useMode();
  const queryClient = useQueryClient();
  const q = useQuery({ queryKey: ['salon', salonId], queryFn: () => getSalon(salonId!), enabled: !!salonId });
  const [draft, setDraft] = useState<Draft | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (!salonId) return null;
  const services = q.data?.services ?? [];
  const nameOf = (id: string) => services.find((x) => x.id === id)?.name;

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await action();
      await queryClient.invalidateQueries({ queryKey: ['salon', salonId] });
      setDraft(null);
    } catch {
      setError(t('errors.unknown'));
    } finally {
      setBusy(false);
    }
  }

  function submit(d: Draft) {
    const price = Number(d.price.replace(',', '.'));
    if (!d.name.trim() || d.serviceIds.length < 2 || !d.price.trim() || !Number.isFinite(price) || price < 0) {
      return setError(t('packages.invalid'));
    }
    run(() => savePackage({ id: d.id, salonId: salonId!, name: d.name, description: d.description, price, serviceIds: d.serviceIds }));
  }

  const edit = (p: Package) =>
    setDraft({ id: p.id, name: p.name, description: p.description ?? '', price: String(p.price), serviceIds: p.serviceIds.filter((x) => nameOf(x)) });

  if (draft) {
    const full = draft.serviceIds.reduce((sum, id) => sum + (services.find((x) => x.id === id)?.price ?? 0), 0);
    return (
      <Page>
        <Panel>
        <Field label={t('packages.name')} value={draft.name} onChangeText={(name) => setDraft({ ...draft, name })} />
        <Field label={t('packages.description')} value={draft.description} onChangeText={(description) => setDraft({ ...draft, description })} />
        <Text style={type.strong}>{t('packages.services')}</Text>
        <View style={s.chips}>
          {services.map((sv) => {
            const on = draft.serviceIds.includes(sv.id);
            return (
              <Chip
                key={sv.id}
                label={`${sv.name}, ${formatKm(sv.price)}`}
                on={on}
                onPress={() => setDraft({ ...draft, serviceIds: on ? draft.serviceIds.filter((x) => x !== sv.id) : [...draft.serviceIds, sv.id] })}
              />
            );
          })}
        </View>
        {full > 0 ? <Text style={type.muted}>{t('packages.separately', { price: formatKm(full) })}</Text> : null}
        <Field label={t('packages.price')} value={draft.price} keyboardType="decimal-pad" onChangeText={(price) => setDraft({ ...draft, price })} />
        {error ? <Text style={s.error}>{error}</Text> : null}
        <Button label={t('packages.saveButton')} disabled={busy} onPress={() => submit(draft)} />
        {draft.id ? <Button label={t('packages.remove')} variant="soft" disabled={busy} onPress={() => run(() => removePackage(draft.id!))} /> : null}
        </Panel>
        <Button label={t('setup.back')} variant="soft" onPress={() => { setDraft(null); setError(null); }} />
      </Page>
    );
  }

  return (
    <Page>
      {q.isError ? <Text style={s.error}>{t('setup.loadFailed')}</Text> : null}
      {q.data && (q.data.packages ?? []).length === 0 ? <Text style={type.muted}>{t('packages.empty')}</Text> : null}
      {(q.data?.packages ?? []).map((p) => (
        <Pressable key={p.id} accessibilityRole="button" style={s.card} onPress={() => edit(p)}>
          <Text style={type.strong}>{p.name}</Text>
          <Text style={type.muted}>{p.serviceIds.map(nameOf).filter(Boolean).join(', ')}</Text>
          <Text style={type.strong}>{formatKm(p.price)}</Text>
        </Pressable>
      ))}
      {q.data && services.length < 2 ? (
        <Text style={type.body}>{t('packages.needServices')}</Text>
      ) : (
        <Button label={t('packages.add')} onPress={() => setDraft(EMPTY)} />
      )}
    </Page>
  );
}

const s = themed(() => StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  card: { backgroundColor: colors.background, borderRadius: radius.lg, padding: space.lg, gap: 2 },
  error: { ...type.strong, color: colors.danger },
}));
