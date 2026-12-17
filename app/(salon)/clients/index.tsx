import { useQuery } from '@tanstack/react-query';
import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { listClients, matchClient } from '../../../src/api/clients';
import { Page } from '../../../src/components/Panel';
import { Photo } from '../../../src/components/ui';
import { useMode } from '../../../src/features/mode/useMode';
import { formatKm } from '../../../src/lib/format';
import { colors, radius, space, themed, type } from '../../../src/lib/theme';
import { localDateLabel } from '../../../src/lib/time';

// Everyone who has booked here: tap a client for their whole history.
export default function Clients() {
  const { t } = useTranslation();
  const router = useRouter();
  const { salonId } = useMode();
  const [query, setQuery] = useState('');
  const q = useQuery({ queryKey: ['clients', salonId], queryFn: () => listClients(salonId!), enabled: !!salonId });
  const all = q.data ?? [];
  const shown = all.filter((c) => matchClient(c, query));

  return (
    <Page keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
      <TextInput
        accessibilityLabel={t('clients.search')}
        value={query}
        onChangeText={setQuery}
        placeholder={t('clients.search')}
        placeholderTextColor={colors.placeholder}
        autoCorrect={false}
        clearButtonMode="while-editing"
        style={s.search}
      />
      {q.isError ? <Text style={s.empty}>{t('clients.loadFailed')}</Text> : null}
      {q.data && all.length === 0 ? <Text style={s.empty}>{t('clients.none')}</Text> : null}
      {q.data && all.length > 0 ? <Text style={type.muted}>{t('clients.total', { count: all.length })}</Text> : null}
      {q.data && all.length > 0 && shown.length === 0 ? <Text style={s.empty}>{t('clients.noMatch')}</Text> : null}
      {shown.map((c) => (
        <Pressable
          key={c.id}
          accessibilityRole="button"
          accessibilityLabel={c.name}
          style={s.row}
          onPress={() => router.push(`/(salon)/clients/client?id=${c.id}` as Href)}
        >
          <Photo uri={null} name={c.name || '?'} style={s.face} />
          <View style={s.text}>
            <Text style={s.name} numberOfLines={1}>{c.name}</Text>
            <Text style={s.line} numberOfLines={1}>
              {c.nextVisit
                ? t('clients.nextVisit', { date: localDateLabel(c.nextVisit) })
                : c.lastVisit
                  ? t('clients.lastVisit', { date: localDateLabel(c.lastVisit) })
                  : t('clients.noVisits')}
            </Text>
            <Text style={type.muted} numberOfLines={1}>{`${t('clients.visitsCount', { count: c.visits })}  ·  ${c.phone}`}</Text>
          </View>
          {c.spent > 0 ? <Text style={s.spent}>{formatKm(c.spent)}</Text> : null}
          <Text style={s.chevron}>›</Text>
        </Pressable>
      ))}
    </Page>
  );
}

const s = themed(() => StyleSheet.create({
  search: { minHeight: 48, borderRadius: radius.pill, backgroundColor: colors.background, paddingHorizontal: space.lg, fontSize: 16, color: colors.text },
  empty: { ...type.body, textAlign: 'center', paddingVertical: space.lg },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, backgroundColor: colors.background, borderRadius: radius.lg, padding: space.md },
  face: { width: 52, height: 52, borderRadius: 26 },
  text: { flex: 1, gap: 1 },
  name: { fontSize: 17, fontWeight: '800', color: colors.text },
  line: { fontSize: 15, color: colors.text },
  spent: { fontSize: 15, fontWeight: '800', color: colors.primary },
  chevron: { fontSize: 28, color: colors.textMuted, lineHeight: 30 },
}));
