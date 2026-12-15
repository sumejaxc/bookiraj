import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react-native';

import Hours from '../app/(salon)/setup/hours';
import { saveWorkingHours } from '../src/api/salonAdmin';
import { initI18n } from '../src/lib/i18n';
import en from '../src/locales/en.json';

jest.mock('../src/lib/supabase', () => ({ supabase: {} }));
jest.mock('expo-router', () => ({
  useNavigation: () => ({ addListener: () => () => {} }),
}));
jest.mock('../src/api/salonAdmin', () => ({ saveWorkingHours: jest.fn().mockResolvedValue(undefined) }));
jest.mock('../src/features/mode/useMode', () => ({ useMode: () => ({ salonId: 's1' }) }));
jest.mock('../src/features/setup/useSalonRole', () => ({
  useSalonStaff: () => ({
    data: [
      { id: 'a', display_name: 'Amra', photo_path: null },
      { id: 'b', display_name: 'Lejla', photo_path: null },
    ],
  }),
}));

type State = { data?: unknown; isSuccess: boolean; isError: boolean };
let mockStates: Record<string, State> = {};
jest.mock('../src/features/setup/queries', () => ({
  useWorkingHours: (id: string | null) => mockStates[id ?? ''] ?? { isSuccess: false, isError: false },
}));

beforeAll(() => initI18n('en'));
beforeEach(() => {
  jest.clearAllMocks();
  mockStates = {};
});

const wrap = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <Hours />
    </QueryClientProvider>,
  );
const saveBtn = () => screen.getByRole('button', { name: en.setup.save });

test('Save is disabled until the selected hairdresser has loaded, and stale rows are gone after switching', async () => {
  mockStates.a = { data: [{ weekday: 1, start: '09:00', end: '17:00' }], isSuccess: true, isError: false };
  await wrap();
  expect(screen.getAllByDisplayValue('09:00').length).toBe(1);
  expect(saveBtn()).not.toBeDisabled();

  await fireEvent.press(screen.getByText('Lejla')); // b has not loaded
  expect(screen.queryByDisplayValue('09:00')).toBeNull();
  expect(saveBtn()).toBeDisabled();
  await fireEvent.press(saveBtn());
  expect(saveWorkingHours).not.toHaveBeenCalled();
});

test('on a load error Save stays disabled and an error shows', async () => {
  mockStates.a = { isSuccess: false, isError: true };
  await wrap();
  expect(screen.getByText(en.setup.loadFailed)).toBeTruthy();
  expect(saveBtn()).toBeDisabled();
  await fireEvent.press(saveBtn());
  expect(saveWorkingHours).not.toHaveBeenCalled();
});

test('saving writes the loaded rows to the loaded hairdresser', async () => {
  mockStates.a = { data: [{ weekday: 1, start: '09:00', end: '17:00' }], isSuccess: true, isError: false };
  await wrap();
  await fireEvent.press(saveBtn());
  expect(saveWorkingHours).toHaveBeenCalledWith('a', [{ weekday: 1, start: '09:00', end: '17:00' }]);
});
