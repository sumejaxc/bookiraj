import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import type { Promotion } from '../../api/promotions';
import { Button } from '../../components/ui';
import { whenText } from '../../lib/promotions';
import { colors, radius, space, type, themed } from '../../lib/theme';

type Props = {
  promo: Promotion;
  // Names of the services it covers; empty means all of them.
  serviceNames: string[];
  today: string;
  onBook?: () => void;
};

// A discount is quiet and tinted. An exclusive offer is the one loud thing on the page: amber, with the places left.
export function PromotionCard({ promo, serviceNames, today, onBook }: Props) {
  const { t } = useTranslation();
  const exclusive = promo.kind === 'exclusive';
  const soldOut = promo.spotsLeft !== null && promo.spotsLeft <= 0;
  const upcoming = promo.startsOn > today;
  return (
    <View style={[s.card, exclusive && s.cardExclusive]}>
      <View style={s.row}>
        <View style={[s.badge, exclusive && s.badgeExclusive]}>
          <Text style={[s.percent, exclusive && s.percentExclusive]}>{t('promotions.offLabel', { percent: promo.percent })}</Text>
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={exclusive ? s.nameExclusive : type.heading}>{promo.name}</Text>
          <Text style={exclusive ? s.mutedExclusive : type.muted}>{whenText(promo, t)}</Text>
        </View>
      </View>
      <Text style={exclusive ? s.mutedExclusive : type.muted}>
        {serviceNames.length ? t('promotions.offOnServices', { names: serviceNames.join(', ') }) : t('promotions.allServices')}
      </Text>
      {exclusive && promo.spotsLeft !== null ? (
        <Text style={s.places}>{soldOut ? t('promotions.soldOut') : t('promotions.spotsLeft', { count: promo.spotsLeft })}</Text>
      ) : null}
      {upcoming ? <Text style={exclusive ? s.mutedExclusive : type.muted}>{t('promotions.startsOn', { date: promo.startsOn.split('-').reverse().slice(0, 2).join('.') + '.' })}</Text> : null}
      {onBook && !soldOut ? <Button label={t('promotions.bookNow')} onPress={onBook} /> : null}
    </View>
  );
}

const s = themed(() => StyleSheet.create({
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: space.lg, gap: space.md },
  cardExclusive: { backgroundColor: colors.accent },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  badge: { minWidth: 64, height: 64, borderRadius: radius.md, backgroundColor: colors.brand, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.sm },
  badgeExclusive: { backgroundColor: colors.onAccent },
  percent: { fontSize: 20, fontWeight: '900', color: colors.onBrand },
  percentExclusive: { color: colors.accent },
  nameExclusive: { ...type.heading, color: colors.onAccent },
  mutedExclusive: { ...type.muted, color: colors.onAccent },
  places: { fontSize: 15, fontWeight: '800', color: colors.onAccent },
}));
