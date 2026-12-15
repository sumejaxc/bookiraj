import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { getAvailableSlots, leaveWaitlist, type Waiting as Entry } from '../../api/booking';
import { Button } from '../../components/ui';
import { colors, radius, space, themed, type } from '../../lib/theme';
import { dateParts, localTime } from '../../lib/time';

// A full day the client is waiting for. It looks for a free time whenever the
// tab is opened; there is no server push yet.
export function WaitingCard({ entry }: { entry: Entry }) {
  const { t } = useTranslation();
  const router = useRouter();
  const queryClient = useQueryClient();
  const slots = useQuery({
    queryKey: ['waiting-slots', entry.id],
    queryFn: () => getAvailableSlots({ salonId: entry.salonId, serviceIds: entry.serviceIds, date: entry.day, staffId: entry.staffId ?? undefined }),
    refetchInterval: 60_000,
    staleTime: 0,
  });
  const first = [...(slots.data ?? [])].sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt))[0];
  const day = `${t(`booking.weekdayShort${dateParts(entry.day).weekday}`)} ${dateParts(entry.day).dayMonth}`;

  async function leave() {
    await leaveWaitlist(entry.id);
    queryClient.invalidateQueries({ queryKey: ['waitlist'] });
  }

  return (
    <View style={[s.card, first && s.found]}>
      <View style={s.head}>
        <View style={{ flex: 1 }}>
          <Text style={[type.strong, first && s.onFound]}>{first ? t('waiting.found') : t('waiting.title')}</Text>
          <Text style={[type.muted, first && s.onFound]}>{`${entry.salonName}, ${day}${first ? `, ${t('waiting.from', { time: localTime(first.startsAt) })}` : ''}`}</Text>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel={t('waiting.remove')} hitSlop={10} onPress={leave}>
          <Text style={[s.x, first && s.onFound]}>✕</Text>
        </Pressable>
      </View>
      {first ? (
        <Button
          label={t('waiting.book')}
          onPress={() => router.push({ pathname: '/book/[salonId]', params: { salonId: entry.salonId, serviceIds: entry.serviceIds.join(','), staffId: entry.staffId ?? 'any', date: entry.day, at: String(Date.now()) } })}
        />
      ) : null}
    </View>
  );
}

const s = themed(() => StyleSheet.create({
  card: { borderRadius: radius.lg, borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.border, padding: space.lg, gap: space.md },
  found: { backgroundColor: colors.accent, borderColor: colors.accent, borderStyle: 'solid' },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  onFound: { color: colors.onAccent },
  x: { fontSize: 18, color: colors.textMuted },
}));
