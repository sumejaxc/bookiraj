// The colours a salon can give its services on the calendar.
export const SERVICE_COLORS = ['#d9577f', '#8e5bd1', '#e8913a', '#2fa597', '#4f7fd6', '#c9a227', '#7a9a3a', '#8a6f62'];

// The service's own colour, or one picked from its name, so the same service is always the same colour.
export function serviceColor(color: string | null | undefined, name: string): string {
  if (color && /^#[0-9a-f]{6}$/i.test(color)) return color;
  return SERVICE_COLORS[[...name].reduce((n, c) => n + c.charCodeAt(0), 0) % SERVICE_COLORS.length];
}
