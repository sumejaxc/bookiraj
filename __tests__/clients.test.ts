jest.mock('../src/lib/supabase', () => ({ supabase: {} }));

import { matchClient, sortClients, type ClientSummary } from '../src/api/clients';

const c = (over: Partial<ClientSummary>): ClientSummary => ({
  id: 'x', name: 'Ana', phone: '+38761111222', hasApp: false, visits: 0, spent: 0, lastVisit: null, nextVisit: null, cancelled: 0, ...over,
});

test('clients with a booking coming up come first, then the latest visit, then the name', () => {
  const list = sortClients([
    c({ id: 'old', name: 'Old', lastVisit: '2026-01-01T10:00:00.000Z' }),
    c({ id: 'new', name: 'New', lastVisit: '2026-11-01T10:00:00.000Z' }),
    c({ id: 'soon', name: 'Soon', lastVisit: '2026-02-01T10:00:00.000Z', nextVisit: '2026-12-20T10:00:00.000Z' }),
    c({ id: 'never-b', name: 'Bea' }),
    c({ id: 'never-a', name: 'Ana' }),
  ]);
  expect(list.map((x) => x.id)).toEqual(['soon', 'new', 'old', 'never-a', 'never-b']);
});

test('search finds a client by part of the name or of the phone number', () => {
  const ana = c({ name: 'Amina Hodžić', phone: '+38761222333' });
  expect(matchClient(ana, 'hodž')).toBe(true);
  expect(matchClient(ana, '061 222')).toBe(false); // the stored number starts +387 61
  expect(matchClient(ana, '61222')).toBe(true);
  expect(matchClient(ana, 'zzz')).toBe(false);
  expect(matchClient(ana, '  ')).toBe(true);
});
