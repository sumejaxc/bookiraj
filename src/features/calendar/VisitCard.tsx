import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { colors, themed } from '../../lib/theme';

const SHOWN = 10;

// The salon's stamp card, drawn with the logo's squares: a white one for every
// earlier visit and the amber booked slot for this one. Sits on purple.
export function VisitCard({ visit }: { visit: number }) {
  const { t } = useTranslation();
  const label = visit === 1 ? t('calendar.firstVisit') : t('calendar.visitNumber', { n: visit });
  return (
    <View accessible accessibilityLabel={label} style={s.card}>
      <View style={s.squares}>
        {Array.from({ length: Math.min(visit, SHOWN) }, (_, i) => (
          <View key={i} style={[s.square, i === Math.min(visit, SHOWN) - 1 && s.now]} />
        ))}
      </View>
      <Text style={s.label}>{label}</Text>
    </View>
  );
}

const s = themed(() => StyleSheet.create({
  card: { gap: 8, marginTop: 16 },
  squares: { flexDirection: 'row', gap: 6 },
  square: { width: 20, height: 20, borderRadius: 5, backgroundColor: colors.onBrand },
  now: { backgroundColor: colors.accent },
  label: { color: colors.onBrand, fontSize: 15, fontWeight: '700' },
}));
