import { useSegments } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { WelcomeScreen } from './WelcomeScreen';

// The welcome screen over everything from the first frame, so nothing else shows
// before it. A link from a password email goes straight to its own screen.
export function Intro() {
  const group = (useSegments() as string[])[0];
  const [open, setOpen] = useState(true);
  if (!open || group === 'reset-password') return null;
  return (
    <View style={StyleSheet.absoluteFill}>
      <WelcomeScreen onLeave={() => setOpen(false)} />
    </View>
  );
}
