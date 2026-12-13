import { rpcErrorKey } from '../src/lib/errors';

test('known RPC error message maps to its key', () => {
  expect(rpcErrorKey({ message: 'slot_taken' })).toBe('slot_taken');
  expect(rpcErrorKey({ message: 'invalid_phone' })).toBe('invalid_phone');
});

test('unknown errors map to unknown', () => {
  expect(rpcErrorKey(new Error('boom'))).toBe('unknown');
  expect(rpcErrorKey(null)).toBe('unknown');
  expect(rpcErrorKey('slot_taken')).toBe('unknown');
});
