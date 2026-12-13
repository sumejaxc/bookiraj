import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, Text } from 'react-native';

import { saveService, type ServiceInput } from '../../../src/api/salonAdmin';
import { formStyles as s } from '../../../src/features/auth/styles';
import { useMode } from '../../../src/features/mode/useMode';
import { ServiceForm } from '../../../src/features/setup/ServiceForm';
import { useSalonStaff } from '../../../src/features/setup/useSalonRole';
import { formatKm } from '../../../src/lib/format';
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
        .select('*, staff_services(staff_id)')
        .eq('salon_id', salonId as string)
        .eq('active', true)
        .order('name');
      if (e) throw e;
      return data;
    },
  });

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
      <ScrollView contentContainerStyle={{ padding: 24 }}>
        <ServiceForm
          key={editing === 'new' ? 'new' : (editing.id ?? 'new')}
          salonId={salonId}
          staff={staffList}
          initial={editing === 'new' ? undefined : editing}
          onSubmit={submit}
          error={error}
        />
        <Pressable onPress={() => { setEditing(null); setError(null); }}>
          <Text style={s.link}>{t('setup.back')}</Text>
        </Pressable>
      </ScrollView>
    );
  }

  return (
    <ScrollView contentContainerStyle={{ padding: 24, gap: 12 }}>
      {(services ?? []).length === 0 ? <Text style={s.text}>{t('setup.noServices')}</Text> : null}
      {(services ?? []).map((sv) => (
        <Pressable
          key={sv.id}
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
              staffIds: sv.staff_services.map((r) => r.staff_id),
            })
          }
        >
          <Text style={s.text}>{sv.name} - {formatKm(Number(sv.price))}</Text>
        </Pressable>
      ))}
      <Pressable style={s.button} onPress={() => setEditing('new')}>
        <Text style={s.buttonText}>{t('setup.addService')}</Text>
      </Pressable>
    </ScrollView>
  );
}
