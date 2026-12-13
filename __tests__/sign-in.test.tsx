import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import SignIn from '../app/(auth)/sign-in';
import { signIn } from '../src/api/auth';
import { initI18n } from '../src/lib/i18n';
import en from '../src/locales/en.json';

jest.mock('../src/api/auth', () => ({ signIn: jest.fn() }));
const mockReplace = jest.fn();
let mockParams: { email?: string } = {};
jest.mock('expo-router', () => ({
  useRouter: () => ({ replace: mockReplace }),
  useLocalSearchParams: () => mockParams,
  Link: ({ children }: { children: React.ReactNode }) => {
    const { Text } = require('react-native');
    return <Text>{children}</Text>;
  },
}));

beforeAll(() => initI18n('en'));
beforeEach(() => {
  jest.clearAllMocks();
  mockParams = {};
});

async function submit(email = 'a@b.c') {
  await fireEvent.changeText(screen.getByPlaceholderText(en.auth.email), email);
  await fireEvent.changeText(screen.getByPlaceholderText(en.auth.password), 'pw');
  await fireEvent.press(screen.getByText(en.auth.signIn));
}

test('email_not_confirmed routes to verify-email with the email', async () => {
  (signIn as jest.Mock).mockRejectedValue({ code: 'email_not_confirmed', message: 'x' });
  await render(<SignIn />);
  await submit();
  await waitFor(() =>
    expect(mockReplace).toHaveBeenCalledWith({
      pathname: '/(auth)/verify-email',
      params: { email: 'a@b.c' },
    }),
  );
});

test('other errors show the generic message', async () => {
  (signIn as jest.Mock).mockRejectedValue({ code: 'invalid_credentials', message: 'x' });
  await render(<SignIn />);
  await submit();
  expect(await screen.findByText(en.auth.signInFailed)).toBeTruthy();
  expect(mockReplace).not.toHaveBeenCalled();
});

test('email is prefilled from the route param', async () => {
  mockParams = { email: 'pre@fill.com' };
  await render(<SignIn />);
  expect(screen.getByPlaceholderText(en.auth.email).props.value).toBe('pre@fill.com');
});

test('after sign-in, a pending return target (booking Confirm) wins over home', async () => {
  const { setAfterSignIn, clearAfterSignIn } = require('../src/features/auth/afterSignIn');
  const target = { pathname: '/book/[salonId]', params: { salonId: 's1', resume: '1' } };
  setAfterSignIn(target);
  (signIn as jest.Mock).mockResolvedValue(undefined);
  await render(<SignIn />);
  await submit();
  await waitFor(() => expect(mockReplace).toHaveBeenCalledWith(target));
  clearAfterSignIn();
});
