// Hex values for props that cannot take a className (tab bar tint, RefreshControl,
// ActivityIndicator). Values come only from Design.md 2.1.

export const colors = {
  brand: '#2563EB',
  navy: '#0F172A',
  surface: '#FFFFFF',
  borderSubtle: '#E2E8F0',
  textPrimary: '#0F172A',
  textSecondary: '#475569',
  // Brand blue at 35% opacity: the subdued bars of the weekly chart (Design.md 5.5).
  brandFaded: 'rgba(37, 99, 235, 0.35)',
  textMuted: '#94A3B8',
} as const;
