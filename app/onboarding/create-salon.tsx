import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

// Placeholder: salon creation arrives in a later task.
export default function CreateSalon() {
  const { t } = useTranslation();
  return (
    <View style={{ flex: 1, padding: 24 }}>
      <Text>{t('profile.registerSalon')}</Text>
    </View>
  );
}
