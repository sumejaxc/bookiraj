import { router } from 'expo-router';
import { act, fireEvent, renderRouter, screen } from 'expo-router/testing-library';
import { useState } from 'react';
import { Pressable, Text } from 'react-native';

import ClientLayout, { unstable_settings } from '../app/(client)/_layout';

// Stands in for the map: whatever was done on it must still be there afterwards.
function Map() {
  const [taps, setTaps] = useState(0);
  return (
    <Pressable onPress={() => setTaps(taps + 1)}>
      <Text>{`map ${taps}`}</Text>
    </Pressable>
  );
}

test('leaving a booking and then the salon returns to the map as it was left', async () => {
  await renderRouter(
    {
      '(client)/_layout': { default: ClientLayout, unstable_settings },
      '(client)/(tabs)/index': Map,
      '(client)/salon/[id]': () => <Text>salon</Text>,
      '(client)/book/[salonId]': () => <Text>services</Text>,
    },
    { initialUrl: '/' },
  );
  const path = () => (screen as unknown as { getPathname(): string }).getPathname();
  await fireEvent.press(screen.getByText('map 0'));
  await act(async () => router.push('/salon/1'));
  await act(async () => router.push('/book/1'));
  await act(async () => router.back());
  expect(path()).toBe('/salon/1');
  await act(async () => router.back());
  expect(path()).toBe('/');
  expect(screen.getByText('map 1')).toBeTruthy();
});
