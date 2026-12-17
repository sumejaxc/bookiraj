import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, Switch, Text, View } from 'react-native';
import { SERVICE_COLORS, serviceColor } from '../../lib/serviceColors';
import { colors, space, type } from '../../lib/theme';
import { Button, Chip } from '../../components/ui';
import { Field } from '../../components/Field';

import type { ServiceInput } from '../../api/salonAdmin';
import { formStyles as s } from '../auth/styles';

type Props = {
  salonId: string;
  staff: { id: string; displayName: string }[];
  initial?: Partial<ServiceInput>;
  onSubmit: (input: ServiceInput) => void;
  error?: string | null;
};

const num = (v: string) => (v.trim() === '' ? 0 : Number(v.replace(',', '.')));

export function ServiceForm({ salonId, staff, initial, onSubmit, error }: Props) {
  const { t } = useTranslation();
  const [name, setName] = useState(initial?.name ?? '');
  const [price, setPrice] = useState(initial?.price !== undefined ? String(initial.price) : '');
  const [work, setWork] = useState(initial?.workMinutes ? String(initial.workMinutes) : '');
  const [hasWait, setHasWait] = useState((initial?.waitMinutes ?? 0) > 0);
  const [wait, setWait] = useState(initial?.waitMinutes ? String(initial.waitMinutes) : '');
  const [finish, setFinish] = useState(initial?.finishMinutes ? String(initial.finishMinutes) : '');
  const [cleanup, setCleanup] = useState(initial?.cleanupMinutes ? String(initial.cleanupMinutes) : '');
  const [color, setColor] = useState<string | null>(initial?.color ?? null);
  const [staffIds, setStaffIds] = useState<string[]>(initial?.staffIds ?? []);

  const workMinutes = num(work);
  const waitMinutes = hasWait ? num(wait) : 0;
  const finishMinutes = hasWait ? num(finish) : 0;
  const total = workMinutes + waitMinutes + finishMinutes;

  function toggle(id: string) {
    setStaffIds((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]));
  }

  return (
    <View style={{ gap: 12 }}>
      <Field label={t('setup.serviceName')} value={name} onChangeText={setName} />
      <Field
        label={t('setup.price')}
        value={price}
        onChangeText={setPrice}
        keyboardType="decimal-pad"
      />
      <Field
        label={t('setup.workMinutes')}
        value={work}
        onChangeText={setWork}
        keyboardType="number-pad"
      />
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Text style={[s.text, { flex: 1 }]}>{t('setup.hasWait')}</Text>
        <Switch value={hasWait} onValueChange={setHasWait} />
      </View>
      {hasWait ? (
        <>
          <Field
            label={t('setup.waitMinutes')}
            value={wait}
            onChangeText={setWait}
            keyboardType="number-pad"
          />
          <Field
            label={t('setup.finishMinutes')}
            value={finish}
            onChangeText={setFinish}
            keyboardType="number-pad"
          />
        </>
      ) : null}
      <Field
        label={t('setup.cleanupMinutes')}
        value={cleanup}
        onChangeText={setCleanup}
        keyboardType="number-pad"
      />
      <Text style={{ color: colors.textMuted }}>{t('setup.cleanupHint')}</Text>
      <Text style={s.text}>{t('setup.total', { count: total })}</Text>

      <Text style={type.strong}>{t('setup.serviceColor')}</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
        {SERVICE_COLORS.map((c) => {
          const on = serviceColor(color, name) === c;
          return (
            <Pressable
              key={c}
              accessibilityRole="button"
              accessibilityLabel={c}
              accessibilityState={{ selected: on }}
              onPress={() => setColor(c)}
              style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: c, borderWidth: on ? 4 : 0, borderColor: colors.text }}
            />
          );
        })}
      </View>

      <Text style={type.strong}>{t('setup.whoDoes')}</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
        {staff.map((st) => (
          <Chip key={st.id} label={st.displayName} on={staffIds.includes(st.id)} onPress={() => toggle(st.id)} />
        ))}
      </View>

      {error ? <Text style={s.error}>{error}</Text> : null}
      <Button
        label={t('setup.save')}
        onPress={() =>
          onSubmit({
            ...(initial?.id ? { id: initial.id } : {}),
            salonId,
            name,
            price: num(price),
            workMinutes,
            waitMinutes,
            finishMinutes,
            cleanupMinutes: num(cleanup),
            color,
            staffIds,
          })
        }
      />
    </View>
  );
}
