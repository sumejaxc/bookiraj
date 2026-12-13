import { saveService, updateSalon } from '../src/api/salonAdmin';
import i18n, { initI18n } from '../src/lib/i18n';

const mockFrom = jest.fn();
jest.mock('../src/lib/supabase', () => ({
  supabase: { from: (...a: unknown[]) => mockFrom(...a) },
}));

beforeAll(() => initI18n('en'));
beforeEach(() => jest.clearAllMocks());

const base = {
  salonId: 's1',
  name: 'Colour',
  price: 40,
  workMinutes: 30,
  waitMinutes: 0,
  finishMinutes: 0,
  cleanupMinutes: 0,
  staffIds: [],
};

test('saveService rejects finishing time without waiting time, client-side', async () => {
  await expect(saveService({ ...base, waitMinutes: 0, finishMinutes: 10 })).rejects.toThrow(
    i18n.t('setup.finishNeedsWait'),
  );
  expect(mockFrom).not.toHaveBeenCalled();
});

test('saveService rejects zero work minutes and negative values', async () => {
  await expect(saveService({ ...base, workMinutes: 0 })).rejects.toThrow(i18n.t('setup.minutesInvalid'));
  await expect(saveService({ ...base, cleanupMinutes: -5 })).rejects.toThrow(
    i18n.t('setup.minutesInvalid'),
  );
  expect(mockFrom).not.toHaveBeenCalled();
});

test('updateSalon rejects a negative cancellation cut-off', async () => {
  await expect(updateSalon('s1', { cancelCutoffHours: -1 })).rejects.toThrow(
    i18n.t('setup.cutoffInvalid'),
  );
  expect(mockFrom).not.toHaveBeenCalled();
});
