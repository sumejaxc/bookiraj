// Bosnian mobile numbers only (+387 6x). Returns the +387 form, or null.
export function toBosnianMobile(input: string): string | null {
  let v = input.replace(/[\s\-/().]/g, '');
  if (v.startsWith('00')) v = '+' + v.slice(2);
  else if (v.startsWith('0')) v = '+387' + v.slice(1);
  return /^\+3876\d{7,8}$/.test(v) ? v : null;
}
