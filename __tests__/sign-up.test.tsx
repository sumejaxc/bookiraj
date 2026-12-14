import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import SignUp from '../app/(auth)/sign-up';
import { signUp } from '../src/api/auth';
import { initI18n } from '../src/lib/i18n';
import en from '../src/locales/en.json';

jest.mock('../src/api/auth', () => ({ signUp: jest.fn().mockResolvedValue(undefined) }));
const mockReplace = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ replace: mockReplace, push: jest.fn() }),
  Link: ({ children }: { children: React.ReactNode }) => {
    const { Text } = require('react-native');
    return <Text>{children}</Text>;
  },
}));

beforeAll(() => initI18n('en'));
beforeEach(() => jest.clearAllMocks());

async function fill(values: Record<string, string>) {
  for (const [label, value] of Object.entries(values)) {
    await fireEvent.changeText(screen.getByPlaceholderText(label), value);
  }
}

const full = {
  [en.auth.fullName]: 'Amra Hodzic',
  [en.auth.email]: 'amra@example.com',
  [en.auth.phone]: '061 123 456',
  [en.auth.password]: 'secret123',
};

test('submitting without a phone shows the phone message and does not sign up', async () => {
  await render(<SignUp />);
  await fill({ ...full, [en.auth.phone]: '' });
  await fireEvent.press(screen.getByText(en.auth.signUp));
  expect(await screen.findByText(en.auth.phoneRequired)).toBeTruthy();
  expect(signUp).not.toHaveBeenCalled();
});

test('a phone that is not a Bosnian mobile is rejected', async () => {
  await render(<SignUp />);
  await fill({ ...full, [en.auth.phone]: '12-34' });
  await fireEvent.press(screen.getByText(en.auth.signUp));
  expect(await screen.findByText(en.auth.phoneBosnian)).toBeTruthy();
  expect(signUp).not.toHaveBeenCalled();
});

test('a blank name is rejected', async () => {
  await render(<SignUp />);
  await fill({ ...full, [en.auth.fullName]: '   ' });
  await fireEvent.press(screen.getByText(en.auth.signUp));
  expect(await screen.findByText(en.auth.nameRequired)).toBeTruthy();
  expect(signUp).not.toHaveBeenCalled();
});

test('a full form calls signUp with the phone in +387 form', async () => {
  await render(<SignUp />);
  await fill(full);
  await fireEvent.press(screen.getByText(en.auth.signUp));
  await waitFor(() => expect(signUp).toHaveBeenCalledTimes(1));
  expect(signUp).toHaveBeenCalledWith({
    fullName: 'Amra Hodzic',
    email: 'amra@example.com',
    phone: '+38761123456',
    password: 'secret123',
    locale: 'en',
  });
});

test('successful sign-up navigates to verify-email with the email', async () => {
  await render(<SignUp />);
  await fill(full);
  await fireEvent.press(screen.getByText(en.auth.signUp));
  await waitFor(() =>
    expect(mockReplace).toHaveBeenCalledWith({
      pathname: '/(auth)/verify-email',
      params: { email: 'amra@example.com' },
    }),
  );
});
