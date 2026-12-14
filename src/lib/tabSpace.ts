import { Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export const TAB_BAR_HEIGHT = 64;

// The floating tab bar covers the bottom of client screens; leave this much room.
// Android keeps its standard bar, which takes its own space.
export function useTabSpace(): number {
  const insets = useSafeAreaInsets();
  return Platform.OS === 'android' ? 0 : TAB_BAR_HEIGHT + Math.max(insets.bottom, 12);
}
