import { validatePromotion, type Promotion, type PromotionInput } from '../src/api/promotions';
import { runsNow, weekdaysText, whenText } from '../src/lib/promotions';
import { initI18n } from '../src/lib/i18n';
import i18n from 'i18next';

jest.mock('../src/lib/supabase', () => ({ supabase: {} }));
beforeAll(() => initI18n('en'));

const base: PromotionInput = { kind: 'discount', name: 'Mornings', percent: 20, startsOn: '2026-12-01', endsOn: '2026-12-31', weekdays: null, fromTime: null, toTime: null, maxUses: null, serviceIds: [] };

test('a sensible offer passes', () => expect(validatePromotion(base)).toBeNull());
test('it needs a name', () => expect(validatePromotion({ ...base, name: ' ' })).toBe('name'));
test('the discount stays between 5 and 90 percent', () => {
  expect(validatePromotion({ ...base, percent: 4 })).toBe('percent');
  expect(validatePromotion({ ...base, percent: 91 })).toBe('percent');
});
test('the end cannot come before the start', () => expect(validatePromotion({ ...base, endsOn: '2026-11-30' })).toBe('dates'));
test('hours come as a pair and in order', () => {
  expect(validatePromotion({ ...base, fromTime: '09:00' })).toBe('times');
  expect(validatePromotion({ ...base, fromTime: '12:00', toTime: '09:00' })).toBe('times');
  expect(validatePromotion({ ...base, fromTime: '09:00', toTime: '12:00' })).toBeNull();
});
test('an exclusive offer needs a number of places', () => {
  expect(validatePromotion({ ...base, kind: 'exclusive' })).toBe('places');
  expect(validatePromotion({ ...base, kind: 'exclusive', maxUses: 3 })).toBeNull();
});

const t = i18n.t.bind(i18n);
test('weekdays read as a run, a list or every day', () => {
  expect(weekdaysText(null, t)).toBe('Every day');
  expect(weekdaysText([1, 2, 3, 4, 5, 6, 7], t)).toBe('Every day');
  expect(weekdaysText([1, 2, 3], t)).toBe('Mon–Wed');
  expect(weekdaysText([6, 7], t)).toBe('Sat, Sun');
  expect(weekdaysText([1, 3, 5], t)).toBe('Mon, Wed, Fri');
});

const promo: Promotion = { ...base, id: 'p1', spotsLeft: null };
test('when text includes the hours and the end date', () => {
  expect(whenText({ ...promo, weekdays: [2], fromTime: '09:00', toTime: '12:00' }, t)).toMatch(/^Tue, 09:00–12:00, until /);
});
test('an offer runs between its first and last day', () => {
  expect(runsNow(promo, '2026-12-15')).toBe(true);
  expect(runsNow(promo, '2027-01-02')).toBe(false);
  expect(runsNow(promo, '2026-11-30')).toBe(false);
});
