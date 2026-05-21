// app/theme/index.ts
// Design tokens for Fidel's strict light theme.

export const Colors = {
  // Brand
  primary: '#0066FF',
  primaryLight: '#E8F0FF',
  primaryDark: '#0052CC',

  // Backgrounds
  background: '#F7F8FA',
  surface: '#FFFFFF',

  // Text
  textPrimary: '#0D1117',
  textSecondary: '#6B7280',
  textTertiary: '#9CA3AF',
  textInverse: '#FFFFFF',

  // TOTP code display
  codeText: '#0D1117',

  // Status
  success: '#10B981',
  warning: '#F59E0B',
  danger: '#EF4444',
  dangerLight: '#FEE2E2',

  // Borders
  border: '#E5E7EB',
  borderLight: '#F3F4F6',

  // Countdown ring
  ringTrack: '#E5E7EB',
  ringFill: '#0066FF',
  ringWarning: '#F59E0B',
  ringDanger: '#EF4444',

  // Grays
  gray50: '#F9FAFB',
  gray100: '#F3F4F6',
  gray200: '#E5E7EB',
  gray400: '#9CA3AF',
  gray500: '#6B7280',
  gray900: '#111827',
} as const

export const Typography = {
  codeFamily: 'System' as const,
  codeSize: 32,
  codeWeight: '700' as const,
  codeLetterSpacing: 6,

  titleSize: 28,
  titleWeight: '700' as const,

  subtitleSize: 17,
  subtitleWeight: '600' as const,

  bodySize: 15,
  bodyWeight: '400' as const,

  captionSize: 12,
  captionWeight: '500' as const,
} as const

export const Spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
} as const

export const Radius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  full: 9999,
} as const

export const Shadows = {
  card: {
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 3,
  },
  button: {
    shadowColor: '#0066FF',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 12,
    elevation: 6,
  },
} as const
