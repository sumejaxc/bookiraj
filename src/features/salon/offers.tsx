import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import type { Package, SalonDetail } from '../../api/salons';
import { Button } from '../../components/ui';
import { formatKm } from '../../lib/format';
import { colors, fonts, radius, space, themed, type } from '../../lib/theme';

type Service = SalonDetail['services'][number];

// How long it takes, drawn as the logo's squares: one for each quarter hour.
function Duration({ minutes }: { minutes: number }) {
  const { t } = useTranslation();
  return (
    <View style={s.duration}>
      <View style={s.squares}>
        {Array.from({ length: Math.min(12, Math.max(1, Math.round(minutes / 15))) }, (_, i) => <View key={i} style={s.square} />)}
      </View>
      <Text style={type.muted}>{t('salons.minutes', { count: minutes })}</Text>
    </View>
  );
}

export function ServiceCard({ service, onBook, featured }: { service: Service; onBook: () => void; featured?: boolean }) {
  const { t } = useTranslation();
  return (
    <View style={[s.card, featured && s.cardFeatured]}>
      <View style={s.text}>
        <Text style={type.heading}>{service.name}</Text>
        <Duration minutes={service.minutes} />
        <Text style={s.price}>{service.varies ? t('search.from', { price: formatKm(service.fromPrice ?? service.price) }) : formatKm(service.fromPrice ?? service.price)}</Text>
      </View>
      <Button label={t('salons.book')} onPress={onBook} />
    </View>
  );
}

export function PackageCard({ pack, items, onBook }: { pack: Package; items: Service[]; onBook: () => void }) {
  const { t } = useTranslation();
  const full = items.reduce((sum, x) => sum + x.price, 0);
  const minutes = items.reduce((sum, x) => sum + x.minutes, 0);
  return (
    <View style={s.pack}>
      <View style={s.packTop}>
        {full > pack.price ? <Text style={s.saving}>{t('packages.save', { amount: formatKm(full - pack.price) })}</Text> : null}
        <Text style={s.packName}>{pack.name}</Text>
        {pack.description ? <Text style={s.packAbout}>{pack.description}</Text> : null}
        <View style={s.prices}>
          <Text style={s.packPrice}>{formatKm(pack.price)}</Text>
          {full > pack.price ? <Text style={s.was}>{formatKm(full)}</Text> : null}
        </View>
      </View>
      <View style={s.packBody}>
        {items.map((x) => (
          <View key={x.id} style={s.item}>
            <View style={s.bullet} />
            <Text style={[type.body, { flex: 1 }]}>{x.name}</Text>
            <Text style={type.muted}>{t('salons.minutes', { count: x.minutes })}</Text>
          </View>
        ))}
        <Duration minutes={minutes} />
        <Button label={t('salons.book')} onPress={onBook} />
      </View>
    </View>
  );
}

const s = themed(() => StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: space.md, backgroundColor: colors.surface, borderRadius: radius.lg, padding: space.lg },
  cardFeatured: { backgroundColor: colors.tint, borderLeftWidth: 6, borderLeftColor: colors.accent },
  text: { flex: 1, gap: 6 },
  price: { fontFamily: fonts.display, fontSize: 22, color: colors.text },
  duration: { flexDirection: 'row', alignItems: 'center', gap: space.sm, flexWrap: 'wrap' },
  squares: { flexDirection: 'row', gap: 3 },
  square: { width: 8, height: 8, borderRadius: 2, backgroundColor: colors.accent },
  pack: { borderRadius: 24, overflow: 'hidden', backgroundColor: colors.surface },
  packTop: { backgroundColor: colors.brand, padding: space.xl, gap: space.xs },
  saving: { alignSelf: 'flex-start', overflow: 'hidden', backgroundColor: colors.accent, color: colors.onAccent, borderRadius: radius.sm, paddingHorizontal: space.md, paddingVertical: 4, fontWeight: '800', marginBottom: space.xs },
  packName: { ...type.title, fontSize: 24, color: colors.onBrand },
  packAbout: { fontSize: 14, color: colors.onBrand, opacity: 0.8 },
  prices: { flexDirection: 'row', alignItems: 'baseline', gap: space.md, marginTop: space.sm },
  packPrice: { fontFamily: fonts.display, fontSize: 38, color: colors.onBrand },
  was: { fontSize: 18, color: colors.onBrand, opacity: 0.6, textDecorationLine: 'line-through' },
  packBody: { padding: space.xl, gap: space.md },
  item: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  bullet: { width: 10, height: 10, borderRadius: 3, backgroundColor: colors.accent },
}));
