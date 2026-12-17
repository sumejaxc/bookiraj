import { fireEvent, render, screen } from '@testing-library/react-native';

import { ServiceForm } from '../src/features/setup/ServiceForm';
import { initI18n } from '../src/lib/i18n';
import en from '../src/locales/en.json';

jest.mock('../src/lib/supabase', () => ({ supabase: {} }));

beforeAll(() => initI18n('en'));

const staff = [{ id: 'st1', displayName: 'Amra' }];

test('with the wait switch off it submits zero wait/finish and shows work minutes as the total', async () => {
  const onSubmit = jest.fn();
  await render(<ServiceForm salonId="s1" staff={staff} onSubmit={onSubmit} />);
  await fireEvent.changeText(screen.getByPlaceholderText(en.setup.serviceName), 'Cut');
  await fireEvent.changeText(screen.getByPlaceholderText(en.setup.price), '20');
  await fireEvent.changeText(screen.getByPlaceholderText(en.setup.workMinutes), '45');
  expect(screen.queryByPlaceholderText(en.setup.waitMinutes)).toBeNull();
  expect(screen.queryByPlaceholderText(en.setup.finishMinutes)).toBeNull();
  expect(screen.getByText(en.setup.total.replace('{{count}}', '45'))).toBeTruthy();
  await fireEvent.press(screen.getByText('Amra'));
  await fireEvent.press(screen.getByText(en.setup.save));
  expect(onSubmit).toHaveBeenCalledWith({
    salonId: 's1',
    name: 'Cut',
    price: 20,
    workMinutes: 45,
    waitMinutes: 0,
    finishMinutes: 0,
    cleanupMinutes: 0,
    color: null,
    staffIds: ['st1'],
  });
});

test('the colour chosen for the service is submitted', async () => {
  const onSubmit = jest.fn();
  await render(<ServiceForm salonId="s1" staff={staff} onSubmit={onSubmit} />);
  await fireEvent.changeText(screen.getByPlaceholderText(en.setup.serviceName), 'Cut');
  await fireEvent.changeText(screen.getByPlaceholderText(en.setup.price), '20');
  await fireEvent.changeText(screen.getByPlaceholderText(en.setup.workMinutes), '45');
  await fireEvent.press(screen.getByLabelText('#2fa597'));
  await fireEvent.press(screen.getByText(en.setup.save));
  expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ color: '#2fa597' }));
});

test('turning the wait switch on reveals the fields and adds them to the total', async () => {
  await render(<ServiceForm salonId="s1" staff={staff} onSubmit={jest.fn()} />);
  await fireEvent.changeText(screen.getByPlaceholderText(en.setup.workMinutes), '30');
  await fireEvent(screen.getByRole('switch'), 'valueChange', true);
  await fireEvent.changeText(screen.getByPlaceholderText(en.setup.waitMinutes), '30');
  await fireEvent.changeText(screen.getByPlaceholderText(en.setup.finishMinutes), '20');
  expect(screen.getByText(en.setup.total.replace('{{count}}', '80'))).toBeTruthy();
});

test('the clean-up field says it is not shown to clients', async () => {
  await render(<ServiceForm salonId="s1" staff={staff} onSubmit={jest.fn()} />);
  expect(screen.getByText(en.setup.cleanupHint)).toBeTruthy();
});
