import { useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, View } from 'react-native';

import { colors } from '../lib/theme';
import { BOOKED, SLOTS } from './Logo';

const STEP = 75; // between one square and the next
const DROP = 260;

// The logo putting itself together: the squares write the "b", then the booked
// slot drops into it. Meant for a purple background.
export function BuildingLogo({ size, onBuilt, fast, inBooked }: {
  size: number;
  onBuilt: () => void;
  fast?: boolean;
  // Shown inside the amber block, moving with it.
  inBooked?: React.ReactNode;
}) {
  const [squares] = useState(() => SLOTS.map(() => new Animated.Value(0)));
  const [booked] = useState(() => new Animated.Value(0));
  const [nudge] = useState(() => new Animated.Value(1));
  const unit = size / 48;

  useEffect(() => {
    let cancelled = false;
    // The letter gives a little as the block lands.
    const give = Animated.sequence([
      Animated.timing(nudge, { toValue: 0.94, duration: 70, useNativeDriver: true }),
      Animated.spring(nudge, { toValue: 1, friction: 4, tension: 180, useNativeDriver: true }),
    ]);
    const build = Animated.sequence([
      Animated.stagger(
        fast ? 28 : STEP,
        squares.map((v) => Animated.timing(v, { toValue: 1, duration: fast ? 170 : DROP, easing: Easing.out(Easing.back(1.6)), useNativeDriver: true })),
      ),
      Animated.delay(fast ? 0 : 120),
      Animated.timing(booked, { toValue: 1, duration: fast ? 180 : 300, easing: Easing.in(Easing.cubic), useNativeDriver: true }),
    ]);
    AccessibilityInfo.isReduceMotionEnabled().then((reduce) => {
      if (cancelled) return;
      if (reduce) {
        [...squares, booked].forEach((v) => v.setValue(1));
        onBuilt();
      } else {
        build.start(({ finished }) => {
          if (!finished) return;
          // In a hurry, don't wait for the bounce to settle.
          if (fast) {
            give.start();
            onBuilt();
          } else {
            give.start((g) => g.finished && onBuilt());
          }
        });
      }
    });
    return () => {
      cancelled = true;
      build.stop();
      give.stop();
    };
    // Runs once: the values are stable and onBuilt is a state setter.
  }, [squares, booked, nudge, onBuilt, fast]);

  const place = (c: (typeof SLOTS)[number]) => ({
    position: 'absolute' as const,
    left: c.x * unit,
    top: c.y * unit,
    width: c.size * unit,
    height: c.size * unit,
    borderRadius: c.round * unit,
  });

  return (
    <View accessible accessibilityRole="image" accessibilityLabel="bookiraj">
      <Animated.View style={{ width: size, height: size, transform: [{ scale: nudge }] }}>
        {SLOTS.map((c, i) => (
          <Animated.View
            key={`${c.x}-${c.y}`}
            style={[
              place(c),
              {
                backgroundColor: colors.onBrand,
                opacity: squares[i].interpolate({ inputRange: [0, 0.6], outputRange: [0, 1], extrapolate: 'clamp' }),
                transform: [{ translateY: squares[i].interpolate({ inputRange: [0, 1], outputRange: [-9 * unit, 0] }) }],
              },
            ]}
          />
        ))}
        <Animated.View
          style={[
            place(BOOKED),
            {
              backgroundColor: colors.accent,
              opacity: booked.interpolate({ inputRange: [0, 0.3], outputRange: [0, 1], extrapolate: 'clamp' }),
              transform: [{ scale: booked.interpolate({ inputRange: [0, 1], outputRange: [3, 1] }) }],
              alignItems: 'center',
              justifyContent: 'center',
            },
          ]}
        >
          {inBooked}
        </Animated.View>
      </Animated.View>
    </View>
  );
}
