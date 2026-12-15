import { useSyncExternalStore } from 'react';
import { Appearance } from 'react-native';

export type Scheme = 'light' | 'dark';

// The same in both themes: the logo's purple and amber, and the text on them.
const fixed = { brand: '#4e2a6e', onBrand: '#ffffff', accent: '#f4a93c', onAccent: '#211a29' };

const palettes = {
  light: {
    ...fixed,
    background: '#ffffff',
    surface: '#f3eff7',
    // Behind screens made of cards.
    page: '#f3eff7',
    text: '#211a29',
    textMuted: '#655e70',
    placeholder: '#6b6b6b',
    border: '#e2dce9',
    primary: '#4e2a6e',
    onPrimary: '#ffffff',
    danger: '#b3261e',
    tint: 'rgba(78, 42, 110, 0.13)',
    glass: 'rgba(255, 255, 255, 0.22)',
    glassEdge: 'rgba(255, 255, 255, 0.55)',
  },
  // Deep plum, not black; primary turns lilac so it reads on it.
  dark: {
    ...fixed,
    background: '#18121f',
    surface: '#271e33',
    page: '#0f0b14',
    text: '#f4eff9',
    textMuted: '#ada2ba',
    placeholder: '#8f849b',
    border: '#3a2f48',
    primary: '#c6a3ec',
    onPrimary: '#211030',
    danger: '#ff8f85',
    tint: 'rgba(198, 163, 236, 0.22)',
    glass: 'rgba(36, 28, 48, 0.3)',
    glassEdge: 'rgba(255, 255, 255, 0.14)',
  },
};

let current: Scheme = 'light';
const listeners = new Set<() => void>();

// The colours of the current theme. Read them while rendering, or inside themed().
export const colors = { ...palettes.light };

// Loaded in app/_layout.tsx; used for the wordmark and headlines only.
export const fonts = { display: 'BricolageGrotesque_800ExtraBold' };

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 };
export const radius = { sm: 8, md: 12, lg: 18, pill: 999 };

const makeType = () =>
  ({
    display: { fontFamily: fonts.display, fontSize: 46, letterSpacing: -1, color: colors.text },
    title: { fontFamily: fonts.display, fontSize: 28, letterSpacing: -0.4, color: colors.text },
    heading: { fontSize: 19, fontWeight: '700', color: colors.text },
    body: { fontSize: 16, color: colors.text },
    strong: { fontSize: 16, fontWeight: '600', color: colors.text },
    muted: { fontSize: 14, color: colors.textMuted },
  }) as const;

export const type = { ...makeType() };

export function setScheme(next: Scheme) {
  if (next === current) return;
  current = next;
  Object.assign(colors, palettes[next]);
  Object.assign(type, makeType());
  // So the keyboard, alerts and Apple's map match. Not available on web.
  Appearance.setColorScheme?.(next);
  listeners.forEach((l) => l());
}

export const useScheme = () =>
  useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => current,
    () => current,
  );

// A style sheet built once per theme, the first time it is used in it.
export function themed<T extends object>(make: () => T): T {
  const built: Partial<Record<Scheme, T>> = {};
  return new Proxy({} as T, { get: (_, key) => (built[current] ??= make())[key as keyof T] });
}
