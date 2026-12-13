import i18n from 'i18next';
import { initI18n, setLanguage } from '../src/lib/i18n';

test('falls back to bs for unknown device language', async () => {
  await initI18n('de');
  expect(i18n.language).toBe('bs');
});

test('uses en for English devices', async () => {
  await initI18n('en-GB');
  expect(i18n.language).toBe('en');
});

test('setLanguage switches language and translations', async () => {
  await initI18n('de');
  await setLanguage('en');
  expect(i18n.language).toBe('en');
  expect(i18n.t('errors.slot_taken')).toBe('This time was just taken. Please pick another.');
  await setLanguage('bs');
  expect(i18n.t('errors.slot_taken')).toBe('Ovaj termin je upravo zauzet. Izaberite drugi.');
});
