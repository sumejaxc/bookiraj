import { isOpen } from '../src/features/search/search';
import { bestDeals } from '../src/lib/deals';

jest.mock('../src/lib/supabase', () => ({ supabase: {} }));

const services = [
  { id: 'cut', price: 25 },
  { id: 'dry', price: 15 },
  { id: 'colour', price: 70 },
];
const pack = (id: string, price: number, serviceIds: string[]) => ({ id, name: id, price, serviceIds });

test('a package applies when all its services are chosen, and each service once', () => {
  const packs = [pack('small', 36, ['cut', 'dry']), pack('big', 72, ['colour', 'dry'])];
  expect(bestDeals(services.slice(0, 2), packs)).toEqual([{ name: 'small', saving: 4 }]);
  // All three chosen: both contain the blow-dry, so only the bigger saving counts.
  expect(bestDeals(services, packs)).toEqual([{ name: 'big', saving: 13 }]);
  expect(bestDeals(services.slice(0, 1), packs)).toEqual([]);
});

test('open now goes by Sarajevo weekday and time', () => {
  const monday = [{ weekday: 1, from: '09:00', to: '17:00' }];
  // 2027-03-01 is a Monday; Sarajevo is one hour ahead of UTC then.
  expect(isOpen(monday, '2027-03-01T08:00:00Z')).toBe(true);
  expect(isOpen(monday, '2027-03-01T07:59:00Z')).toBe(false);
  expect(isOpen(monday, '2027-03-01T16:00:00Z')).toBe(false);
  expect(isOpen(monday, '2027-03-02T10:00:00Z')).toBe(false);
});
