import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';
import { colors } from '../../src/lib/theme';

// Placeholder: the calendar arrives in a later task.
export default function Calendar() {
  const { t } = useTranslation();
  return (
    <View style={{ flex: 1, padding: 24, backgroundColor: colors.background }}>
      <Text>{t('tabs.calendar')}</Text>
    </View>
  );
}
