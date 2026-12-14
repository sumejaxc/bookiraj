// Light palette only for now (dark mode is out of scope).
export const colors = {
  background: '#ffffff',
  surface: '#f3eff7',
  text: '#211a29',
  textMuted: '#655e70',
  placeholder: '#6b6b6b',
  border: '#e2dce9',
  primary: '#4e2a6e',
  onPrimary: '#ffffff',
  danger: '#b3261e',
  accent: '#f4a93c',
};

// Loaded in app/_layout.tsx; used for the wordmark and headlines only.
export const fonts = { display: 'BricolageGrotesque_800ExtraBold' };

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 };
export const radius = { sm: 8, md: 12, lg: 18, pill: 999 };

export const type = {
  display: { fontFamily: fonts.display, fontSize: 46, letterSpacing: -1, color: colors.text },
  title: { fontFamily: fonts.display, fontSize: 28, letterSpacing: -0.4, color: colors.text },
  heading: { fontSize: 19, fontWeight: '700', color: colors.text },
  body: { fontSize: 16, color: colors.text },
  strong: { fontSize: 16, fontWeight: '600', color: colors.text },
  muted: { fontSize: 14, color: colors.textMuted },
} as const;
