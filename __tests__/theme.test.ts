import app from '../app.json';
import { formStyles } from '../src/features/auth/styles';
import { colors, setScheme } from '../src/lib/theme';

test('inputs use the dark theme text colour', () => {
  expect(formStyles.input.color).toBe(colors.text);
});

test('placeholder grey is darker than the old pale one', () => {
  expect(colors.placeholder).toBe('#6b6b6b');
});

test('the app, not the phone, decides between light and dark', () => {
  expect(app.expo.userInterfaceStyle).toBe('automatic');
});

test('style sheets follow the chosen theme', () => {
  const light = formStyles.input.color;
  setScheme('dark');
  expect(formStyles.input.color).toBe(colors.text);
  expect(formStyles.input.color).not.toBe(light);
  setScheme('light');
  expect(formStyles.input.color).toBe(light);
});
