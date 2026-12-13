import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

// Placeholder: the salon list arrives in a later task.
export default function Salons() {
  const { t } = useTranslation();
  return (
    <View style={{ flex: 1, padding: 24 }}>
      <Text>{t('tabs.salons')}</Text>
    </View>
  );
}
