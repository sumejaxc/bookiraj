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

describe('atomic replace via RPC', () => {
  const rpc = jest.fn();
  beforeEach(() => {
    rpc.mockReset().mockResolvedValue({ data: null, error: null });
    const { supabase } = jest.requireMock('../src/lib/supabase');
    supabase.rpc = rpc;
  });

  test('saveWorkingHours calls replace_working_hours once with all rows and never deletes directly', async () => {
    const { saveWorkingHours } = require('../src/api/salonAdmin');
    await saveWorkingHours('st1', [{ weekday: 1, start: '09:00', end: '17:00' }]);
    expect(rpc).toHaveBeenCalledWith('replace_working_hours', {
      p_staff_id: 'st1',
      p_rows: [{ weekday: 1, start: '09:00', end: '17:00' }],
    });
    expect(mockFrom).not.toHaveBeenCalled();
  });

  test('saveWorkingHours rejects bad rows before calling the database', async () => {
    const { saveWorkingHours } = require('../src/api/salonAdmin');
    await expect(
      saveWorkingHours('st1', [{ weekday: 1, start: '17:00', end: '09:00' }]),
    ).rejects.toThrow(i18n.t('setup.hoursInvalid'));
    expect(rpc).not.toHaveBeenCalled();
  });

  test('setStaffServices calls set_staff_services', async () => {
    const { setStaffServices } = require('../src/api/salonAdmin');
    await setStaffServices('st1', ['a', 'b']);
    expect(rpc).toHaveBeenCalledWith('set_staff_services', { p_staff_id: 'st1', p_service_ids: ['a', 'b'] });
  });

  test('saveService replaces staff links with set_service_staff', async () => {
    const { saveService: save } = require('../src/api/salonAdmin');
    mockFrom.mockReturnValue({
      upsert: () => ({ select: () => ({ single: async () => ({ data: { id: 'sv1' }, error: null }) }) }),
    });
    await save({ ...base, staffIds: ['x'] });
    expect(rpc).toHaveBeenCalledWith('set_service_staff', { p_service_id: 'sv1', p_staff_ids: ['x'] });
  });
});
