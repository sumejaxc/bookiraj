import AsyncStorage from '@react-native-async-storage/async-storage';

// The salons last opened on this phone, newest first.
const KEY = 'recent.salons';
const KEEP = 8;

export async function recentSalons(): Promise<string[]> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    const list = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export async function rememberSalon(id: string): Promise<void> {
  try {
    const rest = (await recentSalons()).filter((x) => x !== id);
    await AsyncStorage.setItem(KEY, JSON.stringify([id, ...rest].slice(0, KEEP)));
  } catch {
    // Not remembered; nothing depends on it.
  }
}
