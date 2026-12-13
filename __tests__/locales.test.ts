import bs from '../src/locales/bs.json';
import en from '../src/locales/en.json';

const keys = (o: object, p = ''): string[] =>
  Object.entries(o).flatMap(([k, v]) =>
    typeof v === 'object' ? keys(v, `${p}${k}.`) : [`${p}${k}`],
  );

test('bs and en have the same keys', () => expect(keys(bs).sort()).toEqual(keys(en).sort()));

test('every RPC error key is translated', () => {
  for (const k of [
    'slot_taken',
    'outside_hours',
    'too_soon',
    'too_far',
    'staff_cannot_do_service',
    'not_allowed',
    'cancel_too_late',
    'owner_has_salon',
    'invalid_phone',
    'unknown',
  ]) {
    expect(keys(bs)).toContain(`errors.${k}`);
    expect(keys(en)).toContain(`errors.${k}`);
  }
});
