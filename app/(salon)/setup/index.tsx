import { useRouter, type Href } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, Share, StyleSheet, Text, View } from 'react-native';

import { TimeOffPanel } from '../../../src/features/setup/TimeOffPanel';
import { Menu, MenuRow, Page } from '../../../src/components/Panel';
import { colors, radius, space, themed, type } from '../../../src/lib/theme';
import { useSalonRole } from '../../../src/features/setup/useSalonRole';
import { useMode } from '../../../src/features/mode/useMode';

export default function SetupIndex() {
  const { t } = useTranslation();
  const { salons } = useMode();
  const { salonId, role, ownStaffId, ready } = useSalonRole();
  const salonName = salons.find((x) => x.id === salonId)?.name ?? '';

  const router = useRouter();
  const go = (page: string) => () => router.push(`/(salon)/setup/${page}` as Href);

  if (!ready || !salonId) return <View style={s.blank} />;

  // Hairdressers (non-owners) only manage their own time off.
  if (role !== 'owner') {
    return <Page>{ownStaffId ? <TimeOffPanel staffId={ownStaffId} /> : null}</Page>;
  }

  return (
    <Page>
      <View style={s.hero}>
        <Text style={s.heroName}>{salonName}</Text>
        <Pressable
          accessibilityRole="button"
          style={s.share}
          onPress={() =>
            Share.share({
              message: t('setup.shareMessage', { name: salonName, url: `bookiraj://salon/${salonId}` }),
              url: `bookiraj://salon/${salonId}`,
            })
          }
        >
          <Text style={s.shareText}>{t('setup.share')}</Text>
        </Pressable>
      </View>
      <Menu>
        <MenuRow icon={{ ios: 'storefront', android: 'storefront', web: 'storefront' }} label={t('setup.profile')} onPress={go('profile')} />
        <MenuRow icon={{ ios: 'scissors', android: 'content_cut', web: 'content_cut' }} label={t('setup.services')} onPress={go('services')} />
        <MenuRow icon={{ ios: 'gift', android: 'redeem', web: 'redeem' }} label={t('setup.packages')} onPress={go('packages')} />
        <MenuRow icon={{ ios: 'percent', android: 'sell', web: 'sell' }} label={t('setup.promotions')} onPress={go('promotions')} />
        <MenuRow icon={{ ios: 'person.2', android: 'group', web: 'group' }} label={t('setup.staff')} onPress={go('staff')} />
        <MenuRow icon={{ ios: 'person.crop.circle', android: 'contacts', web: 'contacts' }} label={t('setup.clients')} onPress={go('clients')} />
        <MenuRow icon={{ ios: 'chart.bar', android: 'bar_chart', web: 'bar_chart' }} label={t('setup.stats')} onPress={go('stats')} />
        <MenuRow icon={{ ios: 'clock', android: 'schedule', web: 'schedule' }} label={t('setup.hours')} onPress={go('hours')} />
      </Menu>
      {ownStaffId ? <TimeOffPanel staffId={ownStaffId} /> : null}
    </Page>
  );
}

const s = themed(() => StyleSheet.create({
  blank: { flex: 1, backgroundColor: colors.page },
  hero: { backgroundColor: colors.brand, borderRadius: 28, padding: space.xl, gap: space.lg },
  heroName: { ...type.title, color: colors.onBrand },
  share: { alignSelf: 'flex-start', backgroundColor: colors.accent, borderRadius: radius.pill, minHeight: 44, paddingHorizontal: space.lg, justifyContent: 'center' },
  shareText: { fontWeight: '800', color: colors.onAccent },
}));
