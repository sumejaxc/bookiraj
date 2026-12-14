import { GlassView, isLiquidGlassAvailable } from 'expo-glass-effect';
import type { Tabs } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, PanResponder, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { TAB_BAR_HEIGHT } from '../lib/tabSpace';
import { colors, radius, space } from '../lib/theme';

type Props = Parameters<NonNullable<React.ComponentProps<typeof Tabs>['tabBar']>>[0];

const SHOWN = ['index', 'bookings', 'profile'];
const PAD = 5;

// A floating bar with a bubble under the current tab. Tap a tab, or hold and drag the bubble.
export function BubbleTabBar({ state, descriptors, emitter, navigateToTab }: Props) {
  const insets = useSafeAreaInsets();
  const [width, setWidth] = useState(0);
  const routes = state.routes.filter((r) => SHOWN.includes(r.name));
  // The salon page and booking flow belong to the first tab.
  const active = Math.max(0, routes.findIndex((r) => r.key === state.routes[state.index].key));
  const slot = width ? (width - PAD * 2) / routes.length : 0;
  const x = useRef(new Animated.Value(0)).current;

  // The tab under the finger while the bar is held.
  const [held, setHeld] = useState<number | null>(null);

  useEffect(() => {
    if (!slot || held !== null) return;
    AccessibilityInfo.isReduceMotionEnabled().then((still) => {
      if (still) x.setValue(active * slot);
      else Animated.spring(x, { toValue: active * slot, useNativeDriver: true, speed: 16, bounciness: 9 }).start();
    });
  }, [active, slot, x, held]);

  function select(i: number) {
    const route = routes[i];
    const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
    if (!event.defaultPrevented) navigateToTab(route.key);
  }

  // The responder is made once, so it reads the current values from here.
  const latest = useRef({ slot, count: routes.length, select });
  useEffect(() => {
    latest.current = { slot, count: routes.length, select };
  });
  const [drag] = useState(() => {
    // Puts the bubble under the finger (pageX) and returns the tab it is over.
    const follow = (pageX: number) => {
      const { slot: w, count } = latest.current;
      if (!w) return 0;
      const left = Math.min(Math.max(pageX - space.lg - PAD - w / 2, 0), (count - 1) * w);
      x.setValue(left);
      return Math.round(left / w);
    };
    return PanResponder.create({
      onStartShouldSetPanResponderCapture: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (_, g) => setHeld(follow(g.x0)),
      onPanResponderMove: (_, g) => setHeld(follow(g.moveX)),
      onPanResponderRelease: (_, g) => {
        const i = follow(g.moveX || g.x0);
        setHeld(null);
        latest.current.select(i);
      },
      onPanResponderTerminate: () => setHeld(null),
    });
  });

  const glass = isLiquidGlassAvailable();
  const Bar = glass ? GlassView : View;

  return (
    <View pointerEvents="box-none" style={[s.wrap, { bottom: Math.max(insets.bottom, 12) }]}>
      <View {...drag.panHandlers}>
      <Bar style={[s.bar, !glass && s.solid]} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
        {slot ? <Animated.View style={[s.bubble, { width: slot, transform: [{ translateX: x }, { scale: held === null ? 1 : 1.08 }] }]} /> : null}
        {routes.map((route, i) => {
          const { options } = descriptors[route.key];
          const on = i === active;
          const color = i === (held ?? active) ? colors.primary : colors.textMuted;
          return (
            <Pressable
              key={route.key}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              style={s.tab}
              // Touches are handled by the drag above; this serves VoiceOver.
              onPress={() => select(i)}
            >
              {options.tabBarIcon?.({ focused: on, color, size: 24 })}
              <Text style={[s.label, { color }]} numberOfLines={1}>{options.title}</Text>
            </Pressable>
          );
        })}
      </Bar>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { position: 'absolute', left: space.lg, right: space.lg },
  bar: { flexDirection: 'row', height: TAB_BAR_HEIGHT, padding: PAD, borderRadius: radius.pill },
  solid: { backgroundColor: colors.background, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border, boxShadow: '0 8px 24px rgba(33, 26, 41, 0.18)' },
  bubble: { position: 'absolute', left: PAD, top: PAD, bottom: PAD, borderRadius: radius.pill, backgroundColor: 'rgba(78, 42, 110, 0.13)' },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 2 },
  label: { fontSize: 11, fontWeight: '700' },
});
