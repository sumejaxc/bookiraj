import { clearFilters, EMPTY_SEARCH, filterCount, matchesText, passesFilters, type Search } from '../src/features/search/search';

const salon = { name: 'Salon Mirna', address: 'Titova 5', rating: 4.6, fromPrice: 25, hours: [{ weekday: 2, from: '09:00', to: '17:00' }], serviceNames: ['Manikir', 'Šišanje'], hasOffers: true };
const on = (p: Partial<Search>): Search => ({ ...EMPTY_SEARCH, ...p });

test('with nothing on, every salon passes', () => expect(passesFilters(salon, EMPTY_SEARCH, null, false)).toBe(true));
test('rating', () => {
  expect(passesFilters(salon, on({ minRating: 4.5 }), null, false)).toBe(true);
  expect(passesFilters({ ...salon, rating: 4.2 }, on({ minRating: 4.5 }), null, false)).toBe(false);
  expect(passesFilters({ ...salon, rating: null }, on({ minRating: 4 }), null, false)).toBe(false);
});
test('price looks at the cheapest service', () => {
  expect(passesFilters(salon, on({ maxPrice: 30 }), null, false)).toBe(true);
  expect(passesFilters(salon, on({ maxPrice: 20 }), null, false)).toBe(false);
  expect(passesFilters({ ...salon, fromPrice: null }, on({ maxPrice: 50 }), null, false)).toBe(false);
});
test('distance applies only once the phone location is known', () => {
  expect(passesFilters(salon, on({ maxKm: 2 }), 3.4, false)).toBe(false);
  expect(passesFilters(salon, on({ maxKm: 5 }), 3.4, false)).toBe(true);
  expect(passesFilters(salon, on({ maxKm: 2 }), null, false)).toBe(true);
});
test('offers and weekends', () => {
  expect(passesFilters({ ...salon, hasOffers: false }, on({ offersOnly: true }), null, false)).toBe(false);
  expect(passesFilters(salon, on({ weekendOnly: true }), null, false)).toBe(false);
  expect(passesFilters({ ...salon, hours: [{ weekday: 7, from: '10:00', to: '14:00' }] }, on({ weekendOnly: true }), null, false)).toBe(true);
});
test('the name box also finds services and the street', () => {
  expect(matchesText(salon, 'manikir')).toBe(true);
  expect(matchesText(salon, 'titova')).toBe(true);
  expect(matchesText(salon, 'pedikir')).toBe(false);
});
test('counting and clearing filters', () => {
  const s = on({ minRating: 4, maxPrice: 30, offersOnly: true });
  expect(filterCount(s)).toBe(3);
  expect(filterCount({ ...s, ...clearFilters() })).toBe(0);
});
