import { render } from '@testing-library/react-native';

import SetupLayout from '../app/(salon)/setup/_layout';
import { initI18n } from '../src/lib/i18n';
import { colors } from '../src/lib/theme';

let mockScreenOptions: unknown;
jest.mock('expo-router', () => {
  const Stack = ({ screenOptions }: { screenOptions: unknown }) => {
    mockScreenOptions = screenOptions;
    return null;
  };
  Stack.Screen = () => null;
  return { Stack };
});

beforeAll(() => initI18n('en'));

// iOS 26 makes the native header transparent unless told otherwise; setup
// screens must start below it (seen on a real iPhone).
test('the setup stack header is opaque for every screen', async () => {
  await render(<SetupLayout />);
  expect(mockScreenOptions).toEqual({ headerTransparent: false, headerBackButtonDisplayMode: 'minimal', headerStyle: { backgroundColor: colors.page } });
});
