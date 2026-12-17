import { priceFor, priceRange, pricesVary, totalFor } from '../src/lib/pricing';

const cut = { id: 'cut', price: 20 };
const beard = { id: 'beard', price: 10 };
const senior = { id: 'a', serviceIds: ['cut', 'beard'], prices: { cut: 35 } };
const junior = { id: 'b', serviceIds: ['cut'], prices: { cut: 15 } };
const plain = { id: 'c', serviceIds: ['cut', 'beard'] };

test('a worker without their own price charges the service price', () => {
  expect(priceFor(cut, plain)).toBe(20);
  expect(priceFor(cut, senior)).toBe(35);
  expect(priceFor(cut, null)).toBe(20);
});
test('the range is the cheapest and dearest worker who does it', () => {
  expect(priceRange(cut, [senior, junior, plain])).toEqual({ from: 15, to: 35 });
  expect(priceRange(beard, [senior, junior, plain])).toEqual({ from: 10, to: 10 });
  expect(priceRange(beard, [junior])).toEqual({ from: 10, to: 10 });
});
test('prices vary when any chosen service has different prices', () => {
  expect(pricesVary([cut], [senior, junior])).toBe(true);
  expect(pricesVary([beard], [senior, junior, plain])).toBe(false);
});
test('the total is per worker, or from the cheapest when none is picked', () => {
  const workers = [senior, junior, plain];
  expect(totalFor([cut, beard], senior, [])).toBe(45);
  expect(totalFor([cut], null, [], workers)).toBe(15);
});
test('a package deal comes off the worker prices', () => {
  const pack = { id: 'p', name: 'Cut and beard', price: 40, serviceIds: ['cut', 'beard'] };
  expect(totalFor([cut, beard], senior, [pack])).toBe(40); // 45 − 5
  expect(totalFor([cut, beard], plain, [pack])).toBe(30); // package dearer than 30: no deal
});
