import { useEffect, useRef } from 'react';
import { Keyboard, StyleSheet } from 'react-native';
import MapView, { Marker, Polygon, type Region } from 'react-native-maps';

import { BOSNIA_BORDER } from '../lib/bosnia';
import { colors } from '../lib/theme';

export type MapSalon = { id: string; name: string; latitude: number; longitude: number };

// Whole of Bosnia and Herzegovina.
const BOSNIA = { latitude: 44.1, longitude: 17.8, latitudeDelta: 3.2, longitudeDelta: 3.6 };

type Props = { salons: MapSalon[]; selectedId: string | null; onSelect: (id: string | null) => void; me?: Point | null; recenter?: number; focus?: number };

// Everything around the country, with the country cut out of it.
const OUTSIDE = [
  { latitude: 25, longitude: -5 }, { latitude: 25, longitude: 45 },
  { latitude: 62, longitude: 45 }, { latitude: 62, longitude: -5 },
];
const inBosnia = (r: Region) =>
  r.latitude > 42.4 && r.latitude < 45.4 && r.longitude > 15.6 && r.longitude < 19.8 && r.longitudeDelta < 7;

export function SalonMap({ salons, selectedId, onSelect, me, recenter = 0, focus = 0 }: Props) {
  const map = useRef<MapView>(null);
  const key = salons.map((x) => x.id).join();
  const selected = salons.find((x) => x.id === selectedId);

  // Frame the salons being shown, then follow the selected one.
  useEffect(() => {
    // With a salon picked, stay on it.
    if (salons.length === 0 || selectedId) return;
    map.current?.fitToCoordinates(salons, { edgePadding: { top: 180, right: 60, bottom: 220, left: 60 }, animated: true });
  }, [key]);
  // Only when asked with the location button.
  useEffect(() => {
    if (me && recenter) map.current?.animateToRegion({ ...me, latitudeDelta: 0.08, longitudeDelta: 0.08 });
  }, [recenter, me?.latitude, me?.longitude]);
  useEffect(() => {
    if (selected) map.current?.animateCamera({ center: selected });
  }, [selected?.id]);
  // Picked from the search results: go there and zoom in.
  useEffect(() => {
    if (selected && focus) map.current?.animateToRegion({ latitude: selected.latitude, longitude: selected.longitude, latitudeDelta: 0.03, longitudeDelta: 0.03 });
  }, [focus]);

  return (
    <MapView
      ref={map}
      style={StyleSheet.absoluteFill}
      initialRegion={BOSNIA}
      minZoomLevel={6}
      showsUserLocation={!!me}
      rotateEnabled={false}
      pitchEnabled={false}
      // Pulled or zoomed away from the country: come back.
      onRegionChangeComplete={(r) => { if (!inBosnia(r)) map.current?.animateToRegion(BOSNIA); }}
      onPress={(e) => { Keyboard.dismiss(); if (e.nativeEvent.action !== 'marker-press') onSelect(null); }}
      onPanDrag={() => Keyboard.dismiss()}
    >
      <Polygon coordinates={OUTSIDE} holes={[BOSNIA_BORDER]} fillColor="rgba(120, 116, 128, 0.62)" strokeWidth={0} />
      <Polygon coordinates={BOSNIA_BORDER} fillColor="transparent" strokeColor={colors.primary} strokeWidth={2} />
      {salons.map((x) => (
        <Marker
          key={x.id}
          coordinate={x}
          pinColor={x.id === selectedId ? colors.accent : colors.primary}
          onPress={() => onSelect(x.id)}
        />
      ))}
    </MapView>
  );
}

type Point = { latitude: number; longitude: number };

// Tap the map to place the salon.
export function LocationPicker({ value, onChange }: { value: Point | null; onChange: (p: Point) => void }) {
  return (
    <MapView
      style={{ height: 240, borderRadius: 12 }}
      initialRegion={value ? { ...value, latitudeDelta: 0.01, longitudeDelta: 0.01 } : BOSNIA}
      onPress={(e) => onChange(e.nativeEvent.coordinate)}
    >
      {value ? <Marker coordinate={value} pinColor={colors.primary} /> : null}
    </MapView>
  );
}
