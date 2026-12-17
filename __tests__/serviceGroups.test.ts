import { groupServices, needsHeadings } from '../src/lib/serviceGroups';

const sv = (name: string, category?: string | null, featured = false) => ({ name, category, featured });

test('featured come first, then groups A to Z, then services without a group', () => {
  const g = groupServices([sv('Pramenovi', 'Farbanje'), sv('Manikir', 'Nokti'), sv('Brijanje'), sv('Šišanje', 'Frizura', true), sv('Gel lak', 'Nokti', true), sv('Boja', 'Farbanje')]);
  expect(g.map((x) => x.kind)).toEqual(['featured', 'group', 'group', 'group', 'rest']);
  expect(g[0].items.map((x) => x.name)).toEqual(['Gel lak', 'Šišanje']);
  expect(g.slice(1, 4).map((x) => x.title)).toEqual(['Farbanje', 'Frizura', 'Nokti']);
  expect(g[1].items.map((x) => x.name)).toEqual(['Boja', 'Pramenovi']);
  expect(g[4].items.map((x) => x.name)).toEqual(['Brijanje']);
});

test('a featured service also shows in its own group', () => {
  const g = groupServices([sv('Šišanje', 'Frizura', true)]);
  expect(g.map((x) => x.kind)).toEqual(['featured', 'group']);
});

test('headings only appear when something is grouped or featured', () => {
  expect(needsHeadings(groupServices([sv('A'), sv('B')]))).toBe(false);
  expect(needsHeadings(groupServices([sv('A', 'X')]))).toBe(true);
  expect(needsHeadings(groupServices([sv('A', null, true)]))).toBe(true);
});
