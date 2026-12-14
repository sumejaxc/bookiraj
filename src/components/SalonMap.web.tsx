import { StyleSheet, View } from 'react-native';

import { colors } from '../lib/theme';

export type MapSalon = { id: string; name: string; latitude: number; longitude: number };
type Point = { latitude: number; longitude: number };

// react-native-maps has no web version; the apps are iOS and Android.
export function SalonMap(_: { salons: MapSalon[]; selectedId: string | null; onSelect: (id: string | null) => void; me?: Point | null; recenter?: number; focus?: number }) {
  return <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.surface }]} />;
}
export function LocationPicker(_: { value: Point | null; onChange: (p: Point) => void }) {
  return null;
}
