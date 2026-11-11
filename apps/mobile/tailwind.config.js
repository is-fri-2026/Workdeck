const { hairlineWidth } = require('nativewind/theme');

const token = (name) => `hsl(var(--${name}) / <alpha-value>)`;

/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: 'class',
  content: ['./app/**/*.{ts,tsx}', './src/**/*.{ts,tsx}'],
  presets: [require('nativewind/preset')],
  theme: {
    extend: {
      colors: {
        border: token('border'),
        input: token('input'),
        ring: token('ring'),
        background: token('background'),
        foreground: token('foreground'),
        primary: { DEFAULT: token('primary'), foreground: token('primary-foreground') },
        secondary: { DEFAULT: token('secondary'), foreground: token('secondary-foreground') },
        destructive: { DEFAULT: token('destructive'), foreground: token('destructive-foreground') },
        muted: { DEFAULT: token('muted'), foreground: token('muted-foreground') },
        accent: { DEFAULT: token('accent'), foreground: token('accent-foreground') },
        popover: { DEFAULT: token('popover'), foreground: token('popover-foreground') },
        card: { DEFAULT: token('card'), foreground: token('card-foreground') },
        brand: { hover: token('brand-hover'), tint: token('brand-tint') },
        navy: token('navy'),
        subtle: { foreground: token('subtle-foreground') },
        // Design.md 2.2 status, 2.3 priority, 2.4 category (DEFAULT = background).
        status: {
          new: { DEFAULT: '#F1F5F9', foreground: '#475569' },
          waiting: { DEFAULT: '#FFFBEB', foreground: '#D97706' },
          scheduled: { DEFAULT: '#EEF2FF', foreground: '#4F46E5' },
          'in-progress': { DEFAULT: '#EFF6FF', foreground: '#2563EB' },
          completed: { DEFAULT: '#ECFDF5', foreground: '#059669' },
          cancelled: { DEFAULT: '#FFF1F2', foreground: '#E11D48' },
        },
        priority: {
          urgent: { DEFAULT: '#FEF2F2', foreground: '#DC2626' },
          high: { DEFAULT: '#FFF7ED', foreground: '#EA580C' },
          normal: { DEFAULT: '#F0F9FF', foreground: '#0284C7' },
          low: { DEFAULT: '#F8FAFC', foreground: '#64748B' },
        },
        category: {
          service: { DEFAULT: '#E0F2FE', foreground: '#0369A1' },
          installation: { DEFAULT: '#DCFCE7', foreground: '#15803D' },
          breakdown: { DEFAULT: '#FEE2E2', foreground: '#B91C1C' },
          inspection: { DEFAULT: '#F3E8FF', foreground: '#7E22CE' },
          administration: { DEFAULT: '#F1F5F9', foreground: '#475569' },
        },
      },
      borderRadius: {
        lg: 'var(--radius)',
        md: 'calc(var(--radius) - 2px)',
        sm: 'calc(var(--radius) - 4px)',
      },
      borderWidth: { hairline: hairlineWidth() },
      fontFamily: { sans: ['Inter'] },
    },
  },
  plugins: [require('tailwindcss-animate')],
};
