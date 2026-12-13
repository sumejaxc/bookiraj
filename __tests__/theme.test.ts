import app from '../app.json';
import { formStyles } from '../src/features/auth/styles';
import { colors } from '../src/lib/theme';

test('inputs use the dark theme text colour', () => {
  expect(formStyles.input.color).toBe(colors.text);
});

test('placeholder grey is darker than the old pale one', () => {
  expect(colors.placeholder).toBe('#6b6b6b');
});

test('app is light-only', () => {
  expect(app.expo.userInterfaceStyle).toBe('light');
});
