import { render, screen } from '@testing-library/react-native';

import SignIn from '../app/(auth)/sign-in';
import SignUp from '../app/(auth)/sign-up';
import CreateSalon from '../app/onboarding/create-salon';
import { initI18n } from '../src/lib/i18n';
import { colors } from '../src/lib/theme';
import en from '../src/locales/en.json';

jest.mock('../src/api/auth', () => ({ signIn: jest.fn(), signUp: jest.fn() }));
jest.mock('../src/api/salonAdmin', () => ({ createSalon: jest.fn() }));
jest.mock('../src/features/mode/useMode', () => ({ setModeOverride: jest.fn(), setSelectedSalon: jest.fn() }));
jest.mock('expo-router', () => ({
  useRouter: () => ({ replace: jest.fn(), push: jest.fn() }),
  useLocalSearchParams: () => ({}),
  Link: ({ children }: { children: React.ReactNode }) => {
    const { Text } = require('react-native');
    return <Text>{children}</Text>;
  },
}));

beforeAll(() => initI18n('en'));

function expectLabelled(text: string) {
  expect(screen.getByText(text)).toBeTruthy();
  const input = screen.getByLabelText(text);
  expect(input.props.placeholderTextColor).toBe(colors.placeholder);
}

test('sign-in labels', async () => {
  await render(<SignIn />);
  expectLabelled(en.auth.email);
  expectLabelled(en.auth.password);
});

test('sign-up labels', async () => {
  await render(<SignUp />);
  expectLabelled(en.auth.fullName);
  expectLabelled(en.auth.email);
  expectLabelled(en.auth.phone);
  expectLabelled(en.auth.password);
});

test('create-salon labels', async () => {
  await render(<CreateSalon />);
  for (const k of ['name', 'city', 'address', 'phone'] as const) expectLabelled(en.setup[k]);
});
