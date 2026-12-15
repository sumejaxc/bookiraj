import { Stack } from 'expo-router';

// A salon and booking open on top of the tabs, so the map or list underneath
// stays exactly as it was left. They draw their own headers.
export const unstable_settings = { initialRouteName: '(tabs)' };

export default function ClientLayout() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="salon/[id]" />
      <Stack.Screen name="staff/[id]" />
      <Stack.Screen name="appointment/[id]" />
      <Stack.Screen name="saved" />
      <Stack.Screen name="move/[id]" />
      {/* Booking steps back one screen at a time with its arrow; a swipe would leave all at once. */}
      <Stack.Screen name="book/[salonId]" options={{ gestureEnabled: false }} />
    </Stack>
  );
}
