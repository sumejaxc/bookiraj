import { useQuery, useQueryClient } from '@tanstack/react-query';
import * as Location from 'expo-location';
import { Linking } from 'react-native';

export type Point = { latitude: number; longitude: number };

const KEY = ['location'];

// The position stays on the phone: it only sorts salons and centres the map.
export function useLocation() {
  const queryClient = useQueryClient();
  const q = useQuery({
    queryKey: KEY,
    queryFn: async () => {
      const permission = await Location.getForegroundPermissionsAsync();
      if (!permission.granted) return { point: null as Point | null, canAsk: permission.canAskAgain };
      const fix = (await Location.getLastKnownPositionAsync()) ?? (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }));
      return { point: { latitude: fix.coords.latitude, longitude: fix.coords.longitude } as Point, canAsk: true };
    },
  });

  async function ask() {
    if (q.data && !q.data.canAsk) return Linking.openSettings();
    await Location.requestForegroundPermissionsAsync();
    await queryClient.invalidateQueries({ queryKey: KEY });
  }

  return { point: q.data?.point ?? null, ask };
}

export function distanceKm(a: Point, b: Point): number {
  const rad = Math.PI / 180;
  const h =
    Math.sin(((b.latitude - a.latitude) * rad) / 2) ** 2 +
    Math.cos(a.latitude * rad) * Math.cos(b.latitude * rad) * Math.sin(((b.longitude - a.longitude) * rad) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}
