import { Image } from 'expo-image';
import * as ImageManipulator from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { SymbolView } from 'expo-symbols';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Modal, PanResponder, Pressable, StyleSheet, Text, useWindowDimensions, View, type GestureResponderEvent } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { radius, space } from '../lib/theme';

type Options = { aspect: number; round?: boolean };
type Picked = { uri: string; width: number; height: number; options: Options; done: (uri: string | null) => void };

const MAX_ZOOM = 5;
const dist = (e: GestureResponderEvent) => {
  const [a, b] = e.nativeEvent.touches;
  return Math.hypot(a.pageX - b.pageX, a.pageY - b.pageY);
};

// Choose a photo, then place it: drag to move, pinch or press + and − to zoom. Resolves to the cropped
// file, or null if the person backs out.
export function usePhotoCropper() {
  const [picked, setPicked] = useState<Picked | null>(null);

  async function pick(options: Options): Promise<string | null> {
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 });
    if (res.canceled) return null;
    const a = res.assets[0];
    return new Promise((resolve) => setPicked({ uri: a.uri, width: a.width, height: a.height, options, done: resolve }));
  }

  const element = picked ? (
    <Cropper
      {...picked}
      onClose={(uri) => {
        picked.done(uri);
        setPicked(null);
      }}
    />
  ) : null;

  return { pick, element };
}

function Cropper({ uri, width, height, options, onClose }: Picked & { onClose: (uri: string | null) => void }) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const screen = useWindowDimensions();
  const [busy, setBusy] = useState(false);

  // The frame is the part of the photo that will be kept.
  const frameW = Math.min(screen.width - space.xl * 2, (screen.height * 0.55) * options.aspect);
  const frameH = frameW / options.aspect;
  // At zoom 1 the photo just covers the frame.
  const base = Math.max(frameW / width, frameH / height);

  const [view, setView] = useState({ zoom: 1, x: 0, y: 0 });
  const live = useRef(view);
  const start = useRef({ zoom: 1, x: 0, y: 0, dist: 0 });

  const clamp = (zoom: number, x: number, y: number) => {
    const z = Math.min(MAX_ZOOM, Math.max(1, zoom));
    const mx = Math.max(0, (width * base * z - frameW) / 2);
    const my = Math.max(0, (height * base * z - frameH) / 2);
    return { zoom: z, x: Math.min(mx, Math.max(-mx, x)), y: Math.min(my, Math.max(-my, y)) };
  };
  const apply = (next: { zoom: number; x: number; y: number }) => {
    live.current = next;
    setView(next);
  };

  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: () => {
        start.current = { ...live.current, dist: 0 };
      },
      onPanResponderMove: (e, g) => {
        const touches = e.nativeEvent.touches;
        if (touches.length >= 2) {
          // Two fingers: the spread decides the zoom. Restart the baseline when the second finger lands.
          if (!start.current.dist) start.current = { ...live.current, dist: dist(e) };
          const zoom = (start.current.zoom * dist(e)) / start.current.dist;
          apply(clamp(zoom, start.current.x + g.dx, start.current.y + g.dy));
        } else {
          apply(clamp(live.current.zoom, start.current.x + g.dx, start.current.y + g.dy));
        }
      },
      onPanResponderRelease: () => {
        start.current = { ...live.current, dist: 0 };
      },
    }),
  ).current;

  const zoomBy = (factor: number) => apply(clamp(live.current.zoom * factor, live.current.x, live.current.y));
  const reset = () => apply({ zoom: 1, x: 0, y: 0 });

  async function use() {
    setBusy(true);
    try {
      const { zoom, x, y } = live.current;
      const shown = base * zoom;
      // Where the frame sits on the photo, in the photo's own pixels.
      const left = (width * shown - frameW) / 2 - x;
      const top = (height * shown - frameH) / 2 - y;
      const k = 1 / shown;
      const crop = {
        originX: Math.max(0, Math.round(left * k)),
        originY: Math.max(0, Math.round(top * k)),
        width: Math.min(width, Math.round(frameW * k)),
        height: Math.min(height, Math.round(frameH * k)),
      };
      const ctx = ImageManipulator.ImageManipulator.manipulate(uri).crop(crop);
      const rendered = await (crop.width > 1400 ? ctx.resize({ width: 1400 }) : ctx).renderAsync();
      const saved = await rendered.saveAsync({ format: ImageManipulator.SaveFormat.JPEG, compress: 0.82 });
      onClose(saved.uri);
    } catch {
      onClose(uri);
    }
  }

  const shownW = width * base * view.zoom;
  const shownH = height * base * view.zoom;

  return (
    <Modal visible animationType="slide" onRequestClose={() => onClose(null)} statusBarTranslucent>
      <View style={[s.screen, { paddingTop: insets.top + space.md, paddingBottom: insets.bottom + space.md }]}>
        <View style={s.top}>
          <Pressable accessibilityRole="button" hitSlop={10} onPress={() => onClose(null)}>
            <Text style={s.cancel}>{t('crop.cancel')}</Text>
          </Pressable>
          <Text style={s.title}>{t('crop.title')}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel={t('crop.use')} hitSlop={10} disabled={busy} onPress={use}>
            {busy ? <ActivityIndicator color="#fff" /> : <Text style={s.use}>{t('crop.use')}</Text>}
          </Pressable>
        </View>

        <View style={s.stage}>
          <View {...pan.panHandlers} style={[s.frame, { width: frameW, height: frameH, borderRadius: options.round ? frameW / 2 : radius.md }]}>
            <Image
              source={{ uri }}
              style={{ position: 'absolute', width: shownW, height: shownH, left: (frameW - shownW) / 2 + view.x, top: (frameH - shownH) / 2 + view.y }}
              contentFit="fill"
            />
            {!options.round ? (
              <>
                <View pointerEvents="none" style={[s.line, { left: '33.3%', top: 0, bottom: 0, width: 1 }]} />
                <View pointerEvents="none" style={[s.line, { left: '66.6%', top: 0, bottom: 0, width: 1 }]} />
                <View pointerEvents="none" style={[s.line, { top: '33.3%', left: 0, right: 0, height: 1 }]} />
                <View pointerEvents="none" style={[s.line, { top: '66.6%', left: 0, right: 0, height: 1 }]} />
              </>
            ) : null}
          </View>
          <Text style={s.hint}>{t('crop.hint')}</Text>
        </View>

        <View style={s.zoom}>
          <Pressable accessibilityRole="button" accessibilityLabel={t('crop.zoomOut')} style={s.round} onPress={() => zoomBy(1 / 1.25)}>
            <SymbolView name={{ ios: 'minus', android: 'remove', web: 'remove' }} size={20} tintColor="#fff" />
          </Pressable>
          <View style={s.track}><View style={[s.fill, { width: `${((view.zoom - 1) / (MAX_ZOOM - 1)) * 100}%` }]} /></View>
          <Pressable accessibilityRole="button" accessibilityLabel={t('crop.zoomIn')} style={s.round} onPress={() => zoomBy(1.25)}>
            <SymbolView name={{ ios: 'plus', android: 'add', web: 'add' }} size={20} tintColor="#fff" />
          </Pressable>
          <Pressable accessibilityRole="button" hitSlop={8} onPress={reset}>
            <Text style={s.reset}>{t('crop.reset')}</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#120d18', paddingHorizontal: space.xl, gap: space.lg },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { color: '#fff', fontSize: 17, fontWeight: '800' },
  cancel: { color: 'rgba(255,255,255,0.75)', fontSize: 16, fontWeight: '600' },
  use: { color: '#f3ad3d', fontSize: 16, fontWeight: '800' },
  stage: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.lg },
  frame: { overflow: 'hidden', backgroundColor: '#000', borderWidth: 2, borderColor: 'rgba(255,255,255,0.9)' },
  line: { position: 'absolute', backgroundColor: 'rgba(255,255,255,0.35)' },
  hint: { color: 'rgba(255,255,255,0.65)', fontSize: 14, textAlign: 'center' },
  zoom: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  round: { width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.14)', alignItems: 'center', justifyContent: 'center' },
  track: { flex: 1, height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.2)', overflow: 'hidden' },
  fill: { height: 4, backgroundColor: '#f3ad3d' },
  reset: { color: '#fff', fontSize: 14, fontWeight: '700' },
});
