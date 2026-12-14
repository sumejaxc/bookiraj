import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text } from 'react-native';
import { Field } from '../../../src/components/Field';
import { CategoryTiles } from '../../../src/components/CategoryTiles';
import { LocationPicker } from '../../../src/components/SalonMap';

import { updateSalon } from '../../../src/api/salonAdmin';
import { Page, Panel } from '../../../src/components/Panel';
import { Button } from '../../../src/components/ui';
import { colors, type } from '../../../src/lib/theme';
import { useMode } from '../../../src/features/mode/useMode';
import { supabase } from '../../../src/lib/supabase';

export default function SalonProfile() {
  const { t } = useTranslation();
  const { salonId } = useMode();
  const queryClient = useQueryClient();
  const [f, setF] = useState({
    name: '', address: '', city: '', description: '', phone: '', email: '', cutoff: '2',
  });
  const [point, setPoint] = useState<{ latitude: number; longitude: number } | null>(null);
  const [categories, setCategories] = useState<string[]>([]);
  const [msg, setMsg] = useState<{ text: string; error: boolean } | null>(null);

  const { data } = useQuery({
    queryKey: ['salon-profile', salonId],
    enabled: !!salonId,
    queryFn: async () => {
      const { data: salon, error } = await supabase.from('salons').select('*').eq('id', salonId as string).single();
      if (error) throw error;
      const { data: priv, error: pe } = await supabase
        .from('salon_private').select('notification_email').eq('salon_id', salonId as string).maybeSingle();
      if (pe) throw pe;
      return { salon, email: priv?.notification_email ?? '' };
    },
  });

  useEffect(() => {
    if (!data) return;
    setCategories(data.salon.categories);
    const { latitude, longitude } = data.salon;
    setPoint(latitude != null && longitude != null ? { latitude, longitude } : null);
    setF({
      name: data.salon.name,
      address: data.salon.address ?? '',
      city: data.salon.city ?? '',
      description: data.salon.description ?? '',
      phone: data.salon.phone ?? '',
      email: data.email,
      cutoff: String(data.salon.cancel_cutoff_minutes / 60),
    });
  }, [data]);

  const set = (k: keyof typeof f) => (v: string) => setF((cur) => ({ ...cur, [k]: v }));

  async function save() {
    if (!salonId) return;
    setMsg(null);
    if (!f.name.trim() || categories.length === 0) return setMsg({ text: t('setup.required'), error: true });
    try {
      await updateSalon(salonId, {
        name: f.name.trim(),
        address: f.address || null,
        city: f.city || null,
        description: f.description || null,
        phone: f.phone || null,
        notificationEmail: f.email.trim() || null,
        cancelCutoffHours: Number(f.cutoff.replace(',', '.')),
        categories,
        latitude: point?.latitude ?? null,
        longitude: point?.longitude ?? null,
      });
      await queryClient.invalidateQueries({ queryKey: ['salon-profile', salonId] });
      setMsg({ text: t('setup.saved'), error: false });
    } catch (e) {
      setMsg({ text: e instanceof Error ? e.message : t('errors.unknown'), error: true });
    }
  }

  return (
    <Page>
      <Panel>
        <Field label={t('setup.name')} value={f.name} onChangeText={set('name')} />
        <Field label={t('setup.description')} value={f.description} onChangeText={set('description')} multiline style={{ minHeight: 90, textAlignVertical: 'top' }} />
        <Field label={t('setup.phone')} value={f.phone} onChangeText={set('phone')} keyboardType="phone-pad" />
      </Panel>
      <Panel title={t('setup.categories')}>
        <CategoryTiles
          selected={categories}
          onToggle={(c) => setCategories((cur) => (cur.includes(c) ? cur.filter((x) => x !== c) : [...cur, c]))}
        />
      </Panel>
      <Panel>
        <Field label={t('setup.address')} value={f.address} onChangeText={set('address')} />
        <Field label={t('setup.city')} value={f.city} onChangeText={set('city')} />
        <Text style={type.muted}>{t('setup.location')}</Text>
        {data ? <LocationPicker value={point} onChange={setPoint} /> : null}
      </Panel>
      <Panel>
        <Field label={t('setup.notificationEmail')} value={f.email} onChangeText={set('email')} keyboardType="email-address" autoCapitalize="none" />
        <Field label={t('setup.cancelCutoffHours')} value={f.cutoff} onChangeText={set('cutoff')} keyboardType="decimal-pad" />
      </Panel>
      {msg ? <Text style={[type.strong, msg.error && { color: colors.danger }]}>{msg.text}</Text> : null}
      <Button label={t('setup.save')} onPress={save} />
    </Page>
  );
}
