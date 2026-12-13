import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, Text, TextInput } from 'react-native';

import { updateSalon } from '../../../src/api/salonAdmin';
import { formStyles as s } from '../../../src/features/auth/styles';
import { useMode } from '../../../src/features/mode/useMode';
import { supabase } from '../../../src/lib/supabase';

export default function SalonProfile() {
  const { t } = useTranslation();
  const { salonId } = useMode();
  const queryClient = useQueryClient();
  const [f, setF] = useState({
    name: '', address: '', city: '', description: '', phone: '', email: '', cutoff: '2',
  });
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
    if (!f.name.trim()) return setMsg({ text: t('setup.required'), error: true });
    try {
      await updateSalon(salonId, {
        name: f.name.trim(),
        address: f.address || null,
        city: f.city || null,
        description: f.description || null,
        phone: f.phone || null,
        notificationEmail: f.email.trim() || null,
        cancelCutoffHours: Number(f.cutoff.replace(',', '.')),
      });
      await queryClient.invalidateQueries({ queryKey: ['salon-profile', salonId] });
      setMsg({ text: t('setup.saved'), error: false });
    } catch (e) {
      setMsg({ text: e instanceof Error ? e.message : t('errors.unknown'), error: true });
    }
  }

  return (
    <ScrollView contentContainerStyle={{ padding: 24, gap: 12 }}>
      <TextInput style={s.input} placeholder={t('setup.name')} value={f.name} onChangeText={set('name')} />
      <TextInput style={s.input} placeholder={t('setup.address')} value={f.address} onChangeText={set('address')} />
      <TextInput style={s.input} placeholder={t('setup.city')} value={f.city} onChangeText={set('city')} />
      <TextInput style={s.input} placeholder={t('setup.description')} value={f.description} onChangeText={set('description')} multiline />
      <TextInput style={s.input} placeholder={t('setup.phone')} value={f.phone} onChangeText={set('phone')} keyboardType="phone-pad" />
      <TextInput style={s.input} placeholder={t('setup.notificationEmail')} value={f.email} onChangeText={set('email')} keyboardType="email-address" autoCapitalize="none" />
      <TextInput style={s.input} placeholder={t('setup.cancelCutoffHours')} value={f.cutoff} onChangeText={set('cutoff')} keyboardType="decimal-pad" />
      {msg ? <Text style={msg.error ? s.error : s.text}>{msg.text}</Text> : null}
      <Pressable style={s.button} onPress={save}>
        <Text style={s.buttonText}>{t('setup.save')}</Text>
      </Pressable>
    </ScrollView>
  );
}
