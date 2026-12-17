import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { clientHistory, saveClientNotes } from '../../../src/api/clients';
import { Page, Panel } from '../../../src/components/Panel';
import { Button, Photo } from '../../../src/components/ui';
import { useMode } from '../../../src/features/mode/useMode';
import { formatKm } from '../../../src/lib/format';
import { colors, radius, space, themed, type } from '../../../src/lib/theme';
import { localDateLabel, localTime } from '../../../src/lib/time';

// One client: who they are, what they have spent, and every visit.
export default function Client() {
  const { t } = useTranslation();
  const router = useRouter();
  const { salonId } = useMode();
  const { id } = useLocalSearchParams<{ id: string }>();
  const q = useQuery({ queryKey: ['client', salonId, id], queryFn: () => clientHistory(salonId!, id), enabled: !!salonId && !!id });

  if (q.isError) return <Page><Text style={s.empty}>{t('clients.loadFailed')}</Text></Page>;
  if (!q.data) return <View style={s.blank} />;

  const { name, phone, since, photoUrl, notes, visits } = q.data;
  const now = Date.now();
  const done = visits.filter((v) => v.status === 'confirmed' && !v.noShow && Date.parse(v.startsAt) < now);
  const upcoming = visits.filter((v) => v.status === 'confirmed' && Date.parse(v.startsAt) >= now).reverse();
  const cancelled = visits.filter((v) => v.status === 'cancelled').length;
  const noShows = visits.filter((v) => v.noShow).length;
  const spent = done.reduce((n, v) => n + v.price, 0);
  const past = visits.filter((v) => !upcoming.includes(v));

  const open = (bookingId: string) => router.push({ pathname: '/(salon)/booking/[id]', params: { id: bookingId } });
  const row = (v: (typeof visits)[number]) => (
    <Pressable key={v.id} accessibilityRole="button" style={s.visit} onPress={() => open(v.id)}>
      <View style={s.when}>
        <Text style={s.date} numberOfLines={1} adjustsFontSizeToFit>{localDateLabel(v.startsAt)}</Text>
        <Text style={s.time}>{localTime(v.startsAt)}</Text>
      </View>
      <View style={s.what}>
        <Text style={[s.services, v.status === 'cancelled' && s.struck]} numberOfLines={2}>{v.services.join(', ') || '—'}</Text>
        <Text style={type.muted} numberOfLines={1}>{v.staffName}</Text>
      </View>
      {v.status === 'cancelled' ? <Text style={s.chip}>{t('clients.cancelled')}</Text> : v.noShow ? <Text style={[s.chip, s.noShowChip]}>{t('calendar.noShow')}</Text> : <Text style={s.price}>{formatKm(v.price)}</Text>}
    </Pressable>
  );

  return (
    <Page>
      <View style={s.hero}>
        <Photo uri={photoUrl} name={name || '?'} style={s.avatar} />
        <Text style={s.heroName} numberOfLines={2}>{name}</Text>
        <Text style={s.heroPhone}>{phone}</Text>
        <Pressable accessibilityRole="button" style={s.call} onPress={() => Linking.openURL(`tel:${phone}`)}>
          <Text style={s.callText}>{t('clients.call')}</Text>
        </Pressable>
      </View>

      <View style={s.stats}>
        <Stat value={String(done.length)} label={t('clients.visits')} />
        <Stat value={formatKm(spent)} label={t('clients.spent')} />
        <Stat value={localDateLabel(since)} label={t('clients.since')} />
      </View>
      {cancelled ? <Text style={type.muted}>{`${t('clients.cancelled')}: ${cancelled}`}</Text> : null}
      {noShows ? <Text style={[type.strong, { color: colors.danger }]}>{t('clients.noShows', { count: noShows })}</Text> : null}

      <ClientNotes key={`${id}|${notes ?? ''}`} salonId={salonId!} clientId={id} notes={notes} />

      {upcoming.length ? <Panel title={t('clients.upcoming')}>{upcoming.map(row)}</Panel> : null}
      <Panel title={t('clients.history')}>
        {past.length ? past.map(row) : <Text style={type.muted}>{t('clients.noHistory')}</Text>}
      </Panel>
    </Page>
  );
}

// What the salon wants to remember about this client; only its hairdressers see it.
function ClientNotes({ salonId, clientId, notes }: { salonId: string; clientId: string; notes: string | null }) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [text, setText] = useState(notes ?? '');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; bad?: boolean } | null>(null);
  const changed = text.trim() !== (notes ?? '').trim();

  async function save() {
    setBusy(true);
    setMessage(null);
    try {
      await saveClientNotes(salonId, clientId, text);
      await queryClient.invalidateQueries({ queryKey: ['client', salonId, clientId] });
      setMessage({ text: t('clients.notesSaved') });
    } catch {
      setMessage({ text: t('clients.notesFailed'), bad: true });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Panel title={t('clients.notes')}>
      <Text style={type.muted}>{t('clients.notesHint')}</Text>
      <TextInput
        accessibilityLabel={t('clients.notes')}
        value={text}
        onChangeText={(v) => { setText(v); setMessage(null); }}
        placeholder={t('clients.notesPlaceholder')}
        placeholderTextColor={colors.placeholder}
        multiline
        maxLength={2000}
        style={s.notes}
      />
      {message ? <Text style={message.bad ? s.noteError : type.strong}>{message.text}</Text> : null}
      <Button label={t('clients.notesSave')} disabled={!changed || busy} onPress={save} />
    </Panel>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <View style={s.stat}>
      <Text style={s.statValue} numberOfLines={1} adjustsFontSizeToFit>{value}</Text>
      <Text style={type.muted} numberOfLines={1}>{label}</Text>
    </View>
  );
}

const s = themed(() => StyleSheet.create({
  blank: { flex: 1, backgroundColor: colors.page },
  empty: { ...type.body, textAlign: 'center', paddingVertical: space.lg },
  hero: { backgroundColor: colors.brand, borderRadius: 28, padding: space.xl, alignItems: 'center', gap: space.sm },
  avatar: { width: 84, height: 84, borderRadius: 42, borderWidth: 3, borderColor: colors.accent },
  heroName: { ...type.title, color: colors.onBrand, textAlign: 'center' },
  heroPhone: { fontSize: 17, color: colors.onBrand, opacity: 0.9 },
  call: { marginTop: space.sm, minHeight: 44, paddingHorizontal: space.xl, borderRadius: radius.pill, backgroundColor: colors.accent, justifyContent: 'center' },
  callText: { fontWeight: '800', color: colors.onAccent, fontSize: 16 },
  stats: { flexDirection: 'row', gap: space.sm },
  stat: { flex: 1, backgroundColor: colors.background, borderRadius: radius.lg, paddingVertical: space.md, paddingHorizontal: space.sm, alignItems: 'center', gap: 2 },
  statValue: { fontSize: 20, fontWeight: '800', color: colors.text },
  visit: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.sm },
  when: { width: 108 },
  date: { fontSize: 15, fontWeight: '800', color: colors.text },
  time: { fontSize: 14, color: colors.textMuted },
  what: { flex: 1, gap: 1 },
  services: { fontSize: 15, fontWeight: '600', color: colors.text },
  struck: { textDecorationLine: 'line-through', color: colors.textMuted },
  price: { fontSize: 15, fontWeight: '800', color: colors.primary },
  notes: { minHeight: 120, textAlignVertical: 'top', borderRadius: radius.md, backgroundColor: colors.page, padding: space.md, fontSize: 16, color: colors.text },
  noteError: { ...type.strong, color: colors.danger },
  noShowChip: { backgroundColor: colors.danger, color: '#fff' },
  chip: { overflow: 'hidden', borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3, backgroundColor: colors.tint, color: colors.text, fontSize: 13, fontWeight: '700' },
}));
