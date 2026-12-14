import AsyncStorage from '@react-native-async-storage/async-storage';

// Choices kept on this phone.
type Key = 'language' | 'theme';

export async function loadPreference(key: Key): Promise<string | null> {
  try {
    return await AsyncStorage.getItem(`pref.${key}`);
  } catch {
    return null;
  }
}

export async function savePreference(key: Key, value: string): Promise<void> {
  try {
    await AsyncStorage.setItem(`pref.${key}`, value);
  } catch {
    // Not kept for next time; the choice still applies now.
  }
}
