import { SymbolView } from 'expo-symbols';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { MyBooking } from '../../api/booking';
import { Photo } from '../../components/ui';
import { colors, radius, space, themed, type } from '../../lib/theme';

const chevron = { ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' } as const;

// Who the appointment is with, and under them a photo of where.
export function WhoAndWhere({ booking: b, onWorker, onSalon }: { booking: MyBooking; onWorker?: () => void; onSalon: () => void }) {
  const { t } = useTranslation();
  return (
    <View style={s.both}>
      <Pressable accessibilityRole={onWorker ? 'button' : undefined} disabled={!onWorker} onPress={onWorker} style={s.worker}>
        <Photo uri={b.staffPhotoUrl ?? null} name={b.staffName} style={s.face} />
        <View style={{ flex: 1 }}>
          <Text style={type.muted}>{t('booking.staff')}</Text>
          <Text style={s.name}>{b.staffName}</Text>
        </View>
        {onWorker ? <SymbolView name={chevron} size={18} tintColor={colors.textMuted} /> : null}
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel={b.salonName} onPress={onSalon} style={s.salon}>
        <Photo uri={b.salonPhotoUrl ?? null} name={b.salonName} style={s.cover} />
        <View>
          <Text style={type.heading}>{b.salonName}</Text>
          <Text style={type.muted}>{[b.salonAddress, b.salonCity].filter(Boolean).join(', ')}</Text>
        </View>
      </Pressable>
    </View>
  );
}

const s = themed(() => StyleSheet.create({
  both: { gap: space.md },
  worker: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
  face: { width: 76, height: 76, borderRadius: radius.md },
  name: { fontSize: 22, fontWeight: '800', color: colors.text },
  salon: { gap: space.sm },
  cover: { width: '100%', height: 150, borderRadius: radius.md },
}));
