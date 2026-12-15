import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { setFavourite } from '../src/api/favourites';
import { NewPasswordForm } from '../src/features/auth/NewPasswordForm';
import { SaveButton } from '../src/features/favourites/SaveButton';
import { dayBefore } from '../src/features/notifications/reviewReminders';
import { initI18n } from '../src/lib/i18n';
import en from '../src/locales/en.json';

jest.mock('../src/lib/supabase', () => ({ supabase: {} }));
jest.mock('../src/api/favourites', () => ({ myFavourites: jest.fn().mockResolvedValue([]), setFavourite: jest.fn().mockResolvedValue(undefined) }));
jest.mock('../src/features/auth/useSession', () => ({ useSession: () => ({ session: { user: { id: 'u1' } } }) }));
jest.mock('expo-router', () => ({ useRouter: () => ({ push: jest.fn() }) }));

beforeAll(() => initI18n('en'));

const wrap = (ui: React.ReactElement) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 }, mutations: { gcTime: 0 } } })}>
      {ui}
    </QueryClientProvider>,
  );

test('a new password must be long enough and typed the same twice', async () => {
  const save = jest.fn().mockResolvedValue(undefined);
  await render(<NewPasswordForm onSave={save} />);
  await fireEvent.changeText(screen.getByLabelText(en.password.new), 'abc');
  await fireEvent.press(screen.getByText(en.password.save));
  expect(screen.getByText('The password needs at least 6 characters.')).toBeTruthy();
  await fireEvent.changeText(screen.getByLabelText(en.password.new), 'abcdef');
  await fireEvent.changeText(screen.getByLabelText(en.password.again), 'abcdeg');
  await fireEvent.press(screen.getByText(en.password.save));
  expect(screen.getByText(en.password.different)).toBeTruthy();
  expect(save).not.toHaveBeenCalled();
  await fireEvent.changeText(screen.getByLabelText(en.password.again), 'abcdef');
  await fireEvent.press(screen.getByText(en.password.save));
  expect(save).toHaveBeenCalledWith('abcdef', '');
});

test('the heart saves a salon', async () => {
  await wrap(<SaveButton salonId="s1" name="Demo" />);
  await fireEvent.press(screen.getByLabelText(`${en.saved.add}: Demo`));
  await waitFor(() => expect(setFavourite).toHaveBeenCalledWith('s1', true));
});

test('the day-before reminder skips what is cancelled or less than a day off', () => {
  const now = Date.parse('2027-03-01T10:00:00Z');
  const b = (id: string, startsAt: string, status = 'confirmed') => ({ id, startsAt, status, salonName: 'S', staffName: 'A' }) as never;
  expect(dayBefore([b('a', '2027-03-03T10:00:00Z'), b('b', '2027-03-02T09:00:00Z'), b('c', '2027-03-04T10:00:00Z', 'cancelled')], now))
    .toEqual([{ id: 'before-a', at: Date.parse('2027-03-02T10:00:00Z'), startsAt: '2027-03-03T10:00:00Z', salon: 'S', staff: 'A' }]);
});
