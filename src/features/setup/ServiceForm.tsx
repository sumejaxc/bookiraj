import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, Switch, Text, TextInput, View } from 'react-native';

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
      <TextInput style={s.input} placeholder={t('setup.serviceName')} value={name} onChangeText={setName} />
      <TextInput
        style={s.input}
        placeholder={t('setup.price')}
        value={price}
        onChangeText={setPrice}
        keyboardType="decimal-pad"
      />
      <TextInput
        style={s.input}
        placeholder={t('setup.workMinutes')}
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
          <TextInput
            style={s.input}
            placeholder={t('setup.waitMinutes')}
            value={wait}
            onChangeText={setWait}
            keyboardType="number-pad"
          />
          <TextInput
            style={s.input}
            placeholder={t('setup.finishMinutes')}
            value={finish}
            onChangeText={setFinish}
            keyboardType="number-pad"
          />
        </>
      ) : null}
      <TextInput
        style={s.input}
        placeholder={t('setup.cleanupMinutes')}
        value={cleanup}
        onChangeText={setCleanup}
        keyboardType="number-pad"
      />
      <Text style={{ color: '#666' }}>{t('setup.cleanupHint')}</Text>
      <Text style={s.text}>{t('setup.total', { count: total })}</Text>

      <Text style={s.text}>{t('setup.whoDoes')}</Text>
      {staff.map((st) => (
        <Pressable key={st.id} onPress={() => toggle(st.id)} style={{ flexDirection: 'row', gap: 8 }}>
          <Text style={s.text}>{staffIds.includes(st.id) ? '[x]' : '[ ]'}</Text>
          <Text style={[s.text, staffIds.includes(st.id) && { fontWeight: '700' }]}>{st.displayName}</Text>
        </Pressable>
      ))}

      {error ? <Text style={s.error}>{error}</Text> : null}
      <Pressable
        style={s.button}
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
            staffIds,
          })
        }
      >
        <Text style={s.buttonText}>{t('setup.save')}</Text>
      </Pressable>
    </View>
  );
}
