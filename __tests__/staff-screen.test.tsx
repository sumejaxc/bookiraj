import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { Alert } from 'react-native';

import Staff from '../app/(salon)/setup/staff';
import { removeStaff, saveStaff } from '../src/api/salonAdmin';
import { initI18n } from '../src/lib/i18n';
import en from '../src/locales/en.json';

jest.mock('../src/lib/supabase', () => ({ supabase: {} }));
jest.mock('expo-image-picker', () => ({}));
jest.mock('../src/api/salonAdmin', () => ({ saveStaff: jest.fn().mockResolvedValue('new'), removeStaff: jest.fn() }));
jest.mock('../src/features/mode/useMode', () => ({ useMode: () => ({ salonId: 's1' }) }));
jest.mock('../src/features/setup/useSalonRole', () => ({
  useSalonStaff: () => ({ data: [{ id: 'st1', display_name: 'Amra', photo_path: null }] }),
}));
jest.mock('../src/features/setup/queries', () => ({
  useSalonServices: () => ({
    data: [
      { id: 'sv1', name: 'Cut' },
      { id: 'sv2', name: 'Colour' },
    ],
  }),
  useStaffServiceIds: (id: string | null) => ({ data: id === 'st1' ? ['sv2'] : undefined }),
}));

beforeAll(() => initI18n('en'));
beforeEach(() => jest.clearAllMocks());

const wrap = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <Staff />
    </QueryClientProvider>,
  );

test('a new hairdresser is saved with exactly the picked services', async () => {
  await wrap();
  await fireEvent.changeText(screen.getByPlaceholderText(en.setup.staffName), 'Lejla');
  await fireEvent.press(screen.getByText('Cut'));
  await fireEvent.press(screen.getByText('Colour'));
  await fireEvent.press(screen.getByText('Colour')); // untick again
  await fireEvent.press(screen.getByText(en.setup.addStaff));
  await waitFor(() =>
    expect(saveStaff).toHaveBeenCalledWith(
      expect.objectContaining({ salonId: 's1', displayName: 'Lejla', serviceIds: ['sv1'] }),
    ),
  );
});

test('editing an existing hairdresser starts from their current services', async () => {
  await wrap();
  await fireEvent.press(screen.getByText('Amra'));
  await fireEvent.press(screen.getByText('Cut'));
  await fireEvent.press(screen.getByText(en.setup.save));
  await waitFor(() =>
    expect(saveStaff).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'st1', displayName: 'Amra', serviceIds: ['sv2', 'sv1'] }),
    ),
  );
});

test('a worker is removed only after confirming, and a refusal says why', async () => {
  const ask = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  (removeStaff as jest.Mock).mockRejectedValue({ message: 'staff_has_bookings' });
  await wrap();
  await fireEvent.press(screen.getByText('Amra'));
  await fireEvent.press(screen.getByText(en.setup.removeStaff));
  expect(removeStaff).not.toHaveBeenCalled();
  ask.mock.calls[0][2]!.find((b) => b.style === 'destructive')!.onPress!();
  expect(await screen.findByText(en.errors.staff_has_bookings)).toBeTruthy();
  expect(removeStaff).toHaveBeenCalledWith('st1');
});
