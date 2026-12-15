import { useRouter, type Href } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { photoUrl } from '../../../src/api/salonAdmin';
import { Page, Panel } from '../../../src/components/Panel';
import { Button, Photo } from '../../../src/components/ui';
import { useMode } from '../../../src/features/mode/useMode';
import { useSalonStaff } from '../../../src/features/setup/useSalonRole';
import { colors, radius, space, themed, type } from '../../../src/lib/theme';

// Everyone who works here. Tap a person to open their page.
export default function Staff() {
  const { t } = useTranslation();
  const router = useRouter();
  const { salonId } = useMode();
  const { data: staff } = useSalonStaff(salonId);
  const open = (id: string) => router.push(`/(salon)/setup/worker?id=${id}` as Href);

  return (
    <Page>
      {(staff ?? []).length === 0 ? <Text style={s.empty}>{t('setup.noStaff')}</Text> : (
        <Panel>
          {(staff ?? []).map((st) => (
            <Pressable key={st.id} accessibilityRole="button" accessibilityLabel={st.display_name} style={s.row} onPress={() => open(st.id)}>
              <Photo uri={st.photo_path ? photoUrl(st.photo_path) : null} name={st.display_name} style={s.face} />
              <Text style={[type.heading, { flex: 1 }]} numberOfLines={1}>{st.display_name}</Text>
              <Text style={s.chevron}>›</Text>
            </Pressable>
          ))}
        </Panel>
      )}
      <Button label={t('setup.addStaff')} onPress={() => open('new')} />
    </Page>
  );
}

const s = themed(() => StyleSheet.create({
  empty: { ...type.body, textAlign: 'center', paddingVertical: space.lg },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, backgroundColor: colors.page, borderRadius: radius.lg, padding: space.md },
  face: { width: 56, height: 56, borderRadius: 28 },
  chevron: { fontSize: 28, color: colors.textMuted, lineHeight: 30 },
}));
