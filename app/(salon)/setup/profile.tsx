import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';
import { Image } from 'expo-image';
import { Pressable } from 'react-native';
import { addPhoto, photoUrl, removePhoto } from '../../../src/api/salonAdmin';
import { usePhotoCropper } from '../../../src/components/PhotoCropper';
import { SaveFooter, SavedToast, useFooterSpace, useUnsavedGuard } from '../../../src/components/SaveForm';
import { Field } from '../../../src/components/Field';
import { CategoryTiles } from '../../../src/components/CategoryTiles';
import { LocationPicker } from '../../../src/components/SalonMap';

import { updateSalon } from '../../../src/api/salonAdmin';
import { Page, Panel } from '../../../src/components/Panel';
import { colors, type } from '../../../src/lib/theme';
import { useMode } from '../../../src/features/mode/useMode';
import { supabase } from '../../../src/lib/supabase';

export default function SalonProfile() {
  const { t } = useTranslation();
  const { salonId } = useMode();
  const footerSpace = useFooterSpace();
  const cropper = usePhotoCropper();
  const galleryKey = ['salon-photos', salonId];
  const gallery = useQuery({
    queryKey: galleryKey,
    enabled: !!salonId,
    queryFn: async () => {
      const { data: rows, error: e } = await supabase.from('salon_photos').select('id, path').eq('salon_id', salonId as string).order('position');
      if (e) throw e;
      return rows;
    },
  });
  // Pictures are saved the moment they are added or removed; they are not part of the form below.
  async function addToGallery() {
    if (!salonId) return;
    try {
      const uri = await cropper.pick({ aspect: 4 / 3 });
      if (!uri) return;
      await addPhoto(salonId, uri);
      await queryClient.invalidateQueries({ queryKey: galleryKey });
      await queryClient.invalidateQueries({ queryKey: ['salon', salonId] });
    } catch (e) {
      setError(e instanceof Error ? e.message : t('errors.unknown'));
    }
  }
  async function removeFromGallery(id: string) {
    try {
      await removePhoto(id);
      await queryClient.invalidateQueries({ queryKey: galleryKey });
      await queryClient.invalidateQueries({ queryKey: ['salon', salonId] });
    } catch (e) {
      setError(e instanceof Error ? e.message : t('errors.unknown'));
    }
  }
  const queryClient = useQueryClient();
  const [f, setF] = useState({
    name: '', address: '', city: '', description: '', phone: '', email: '', cutoff: '2',
  });
  const [point, setPoint] = useState<{ latitude: number; longitude: number } | null>(null);
  const [categories, setCategories] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [savedAt, setSavedAt] = useState<number | null>(null);
  // What the form looked like when it was last loaded or saved, to tell what changed.
  const [clean, setClean] = useState('');
  const snapshot = JSON.stringify({ f, categories, point });
  const dirty = clean !== '' && snapshot !== clean;
  useUnsavedGuard(dirty);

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

  const load = useCallback(() => {
    if (!data) return;
    const { latitude, longitude } = data.salon;
    const nextPoint = latitude != null && longitude != null ? { latitude, longitude } : null;
    const next = {
      name: data.salon.name,
      address: data.salon.address ?? '',
      city: data.salon.city ?? '',
      description: data.salon.description ?? '',
      phone: data.salon.phone ?? '',
      email: data.email,
      cutoff: String(data.salon.cancel_cutoff_minutes / 60),
    };
    setCategories(data.salon.categories);
    setPoint(nextPoint);
    setF(next);
    setClean(JSON.stringify({ f: next, categories: data.salon.categories, point: nextPoint }));
  }, [data]);
  useEffect(load, [load]);

  const set = (k: keyof typeof f) => (v: string) => setF((cur) => ({ ...cur, [k]: v }));

  async function save() {
    if (!salonId || busy) return;
    setError(null);
    if (!f.name.trim() || categories.length === 0) return setError(t('setup.required'));
    setBusy(true);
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
      setSavedAt(Date.now());
    } catch (e) {
      setError(e instanceof Error ? e.message : t('errors.unknown'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={{ flex: 1 }}>
    <Page contentContainerStyle={{ paddingBottom: footerSpace }}>
      <Panel title={t('setup.salonPhotos')}>
        <Text style={type.muted}>{t('setup.salonPhotosHint')}</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {(gallery.data ?? []).map((p, i) => (
            <View key={p.id} style={{ width: '31.5%', aspectRatio: 1 }}>
              <Image source={{ uri: photoUrl(p.path) }} style={{ width: '100%', height: '100%', borderRadius: 12 }} />
              {i === 0 ? <Text style={{ position: 'absolute', left: 4, bottom: 4, backgroundColor: colors.accent, color: colors.onAccent, borderRadius: 6, overflow: 'hidden', paddingHorizontal: 6, fontSize: 11, fontWeight: '800' }}>{t('setup.cover')}</Text> : null}
              <Pressable accessibilityRole="button" accessibilityLabel={t('setup.removePhoto')} hitSlop={8} style={{ position: 'absolute', top: 4, right: 4, width: 28, height: 28, borderRadius: 14, backgroundColor: 'rgba(0,0,0,0.6)', alignItems: 'center', justifyContent: 'center' }} onPress={() => removeFromGallery(p.id)}>
                <Text style={{ color: '#fff', fontWeight: '700' }}>✕</Text>
              </Pressable>
            </View>
          ))}
          <Pressable accessibilityRole="button" accessibilityLabel={t('setup.addPhoto')} style={{ width: '31.5%', aspectRatio: 1, borderRadius: 12, borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.primary, alignItems: 'center', justifyContent: 'center' }} onPress={addToGallery}>
            <Text style={{ fontSize: 26, color: colors.primary }}>＋</Text>
            <Text style={type.muted}>{t('setup.addPhoto')}</Text>
          </Pressable>
        </View>
      </Panel>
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
      {error ? <Text style={[type.strong, { color: colors.danger }]}>{error}</Text> : null}
    </Page>
    <SaveFooter dirty={dirty} busy={busy} onSave={save} />
    <SavedToast savedAt={savedAt} />
    {cropper.element}
    </View>
  );
}
