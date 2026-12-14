import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Animated, Pressable, StyleSheet } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { BuildingLogo } from '../../components/BuildingLogo';
import { colors, themed } from '../../lib/theme';

const SIZE = 184;

// Pops up over the screen right after booking: the logo writes its "b", the
// amber slot drops in and gets ticked. Gone in about a second and a half; tap to skip.
export function BookedMoment({ onDone }: { onDone: () => void }) {
  const { t } = useTranslation();
  const [built, setBuilt] = useState(false);
  const [pop] = useState(() => new Animated.Value(0));
  const [tick] = useState(() => new Animated.Value(0));
  const [shown] = useState(() => new Animated.Value(1));
  const onBuilt = useCallback(() => setBuilt(true), []);

  useEffect(() => {
    Animated.spring(pop, { toValue: 1, friction: 6, tension: 120, useNativeDriver: true }).start();
  }, [pop]);

  useEffect(() => {
    if (!built) return;
    const end = Animated.sequence([
      Animated.spring(tick, { toValue: 1, friction: 4, tension: 200, useNativeDriver: true }),
      Animated.delay(200),
      Animated.timing(shown, { toValue: 0, duration: 180, useNativeDriver: true }),
    ]);
    end.start(({ finished }) => finished && onDone());
    return () => end.stop();
  }, [built, tick, shown, onDone]);

  return (
    <Animated.View style={[s.over, { opacity: shown }]}>
      <Pressable accessibilityRole="button" accessibilityLabel={t('booking.bookedMoment')} style={s.fill} onPress={onDone}>
        <Animated.View style={[s.tile, { opacity: pop, transform: [{ scale: pop.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] }) }] }]}>
          <BuildingLogo
            fast
            size={SIZE}
            onBuilt={onBuilt}
            inBooked={
              <Animated.View style={{ opacity: tick, transform: [{ scale: tick }] }}>
                <Svg width={34} height={34} viewBox="0 0 24 24">
                  <Path d="M4 12.5 L9.5 18 L20 6.5" stroke={colors.onAccent} strokeWidth={4.5} strokeLinecap="round" strokeLinejoin="round" fill="none" />
                </Svg>
              </Animated.View>
            }
          />
        </Animated.View>
      </Pressable>
    </Animated.View>
  );
}

const s = themed(() => StyleSheet.create({
  over: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: 'rgba(20, 12, 28, 0.55)', zIndex: 10 },
  fill: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  // The app icon itself: the mark on its purple tile.
  tile: { width: SIZE, height: SIZE, borderRadius: SIZE / 4, backgroundColor: colors.brand, boxShadow: '0 18px 48px rgba(0, 0, 0, 0.35)' },
}));
