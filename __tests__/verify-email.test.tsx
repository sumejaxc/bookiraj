import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import VerifyEmail from '../app/(auth)/verify-email';
import { resendVerification } from '../src/api/auth';
import { initI18n } from '../src/lib/i18n';
import en from '../src/locales/en.json';

jest.mock('../src/api/auth', () => ({
  resendVerification: jest.fn().mockResolvedValue(undefined),
  signOut: jest.fn(),
}));
jest.mock('../src/lib/supabase', () => ({
  supabase: { auth: { getSession: jest.fn().mockResolvedValue({ data: { session: null } }) } },
}));
const mockReplace = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ replace: mockReplace }),
  useLocalSearchParams: () => ({ email: 'new@user.com' }),
}));

beforeAll(() => initI18n('en'));
beforeEach(() => jest.clearAllMocks());

test('resend works without a session, using the route email', async () => {
  await render(<VerifyEmail />);
  await fireEvent.press(screen.getByText(en.auth.verifyResend));
  await waitFor(() => expect(resendVerification).toHaveBeenCalledWith('new@user.com'));
  expect(await screen.findByText(en.auth.resent)).toBeTruthy();
});

test('continue goes to sign-in with the email prefilled', async () => {
  await render(<VerifyEmail />);
  await fireEvent.press(screen.getByText(en.auth.verifyContinue));
  await waitFor(() =>
    expect(mockReplace).toHaveBeenCalledWith({
      pathname: '/(auth)/sign-in',
      params: { email: 'new@user.com' },
    }),
  );
});
