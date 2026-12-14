import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Field } from '../../src/components/Field';

import { createSalon } from '../../src/api/salonAdmin';
import { LogoMark } from '../../src/components/Logo';
import { Panel } from '../../src/components/Panel';
import { ScreenHeader } from '../../src/components/ScreenHeader';
import { Button } from '../../src/components/ui';
import { colors, space, themed, type } from '../../src/lib/theme';
import { setModeOverride, setSelectedSalon } from '../../src/features/mode/useMode';
import { rpcErrorKey } from '../../src/lib/errors';

export default function CreateSalon() {
  const { t } = useTranslation();
  const router = useRouter();
  const [name, setName] = useState('');
  const [city, setCity] = useState('');
  const [address, setAddress] = useState('');
  const [phone, setPhone] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (!name.trim() || !city.trim()) {
      setError(t('setup.required'));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const id = await createSalon({ name: name.trim(), city: city.trim(), address, phone });
      setSelectedSalon(id);
      setModeOverride('salon');
      router.replace('/(salon)/setup' as Href);
    } catch (e) {
      setError(t(`errors.${rpcErrorKey(e)}`));
    } finally {
      setBusy(false);
    }
  }

  const header = (
    <ScreenHeader title="" background={colors.page} onBack={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
  );

  return (
    <KeyboardAvoidingView style={s.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      {header}
      <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" contentContainerStyle={s.content}>
        <View style={s.head}>
          <LogoMark size={64} />
          <Text style={s.title}>{t('setup.createTitle')}</Text>
        </View>
        <Panel>
          <Field label={t('setup.name')} value={name} onChangeText={setName} />
          <Field label={t('setup.city')} value={city} onChangeText={setCity} />
          <Field label={t('setup.address')} value={address} onChangeText={setAddress} />
          <Field label={t('setup.phone')} value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
          {error ? <Text style={s.error}>{error}</Text> : null}
          <Button label={t('setup.create')} onPress={submit} disabled={busy} />
        </Panel>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const s = themed(() => StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.page },
  content: { flexGrow: 1, justifyContent: 'center', padding: space.lg, gap: space.lg, width: '100%', maxWidth: 480, alignSelf: 'center' },
  head: { alignItems: 'center', gap: space.md },
  title: { ...type.title, textAlign: 'center' },
  error: { ...type.strong, color: colors.danger },
}));
