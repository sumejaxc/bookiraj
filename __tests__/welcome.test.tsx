import { act, render, screen } from '@testing-library/react-native';
import { AccessibilityInfo } from 'react-native';

import Welcome from '../app/welcome';
import { useSession } from '../src/features/auth/useSession';
import { initI18n } from '../src/lib/i18n';
import en from '../src/locales/en.json';

const mockReplace = jest.fn();
jest.mock('../src/lib/supabase', () => ({ supabase: {} }));
jest.mock('../src/features/auth/useSession', () => ({ useSession: jest.fn() }));
jest.mock('expo-router', () => ({
  useRouter: () => ({ replace: mockReplace, push: jest.fn() }),
  useSegments: () => ['welcome'],
}));

beforeAll(() => initI18n('en'));
beforeEach(() => {
  jest.clearAllMocks();
  jest.useFakeTimers();
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(false);
});
afterEach(() => jest.useRealTimers());

const open = async (session: unknown) => {
  (useSession as jest.Mock).mockReturnValue({ session, loading: false });
  await render(<Welcome />);
  // Let the logo build, then the pause after it.
  for (let i = 0; i < 4; i++) await act(async () => jest.advanceTimersByTime(1500));
};

test('signed out, it stays and offers the ways in', async () => {
  await open(null);
  expect(screen.getByText(en.auth.signIn)).toBeTruthy();
  expect(mockReplace).not.toHaveBeenCalled();
});

test('signed in, it carries on by itself after the logo', async () => {
  await open({ user: { id: 'u1' } });
  expect(mockReplace).toHaveBeenCalledWith('/');
});
