import { toBosnianMobile } from '../src/lib/phone';

test('accepts the usual ways of writing a Bosnian mobile number', () => {
  for (const v of ['061 123 456', '+387 61 123 456', '00387 61 123 456', '061/123-456']) {
    expect(toBosnianMobile(v)).toBe('+38761123456');
  }
});

test('rejects foreign numbers, landlines and junk', () => {
  for (const v of ['+385 91 123 4567', '033 123 456', '061 123', 'abc', '']) {
    expect(toBosnianMobile(v)).toBeNull();
  }
});
