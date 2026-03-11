import { Platform, StyleSheet } from 'react-native';

export const Colors = {
  background: '#04060F',
  surface: '#0D1117',
  surfaceGlass: 'rgba(16, 20, 30, 0.65)',
  surfaceGlassLight: 'rgba(255, 255, 255, 0.04)',
  surfaceElevated: 'rgba(22, 27, 40, 0.80)',
  primary: '#00E5FF',
  primaryMuted: '#0097A7',
  primaryDim: 'rgba(0, 229, 255, 0.12)',
  primaryGlow: 'rgba(0, 229, 255, 0.35)',
  secondary: '#8B5CF6',
  secondaryDim: 'rgba(139, 92, 246, 0.12)',
  secondaryGlow: 'rgba(139, 92, 246, 0.35)',
  accent: '#A78BFA',
  success: '#34D399',
  successDim: 'rgba(52, 211, 153, 0.12)',
  warning: '#FBBF24',
  warningDim: 'rgba(251, 191, 36, 0.12)',
  error: '#F43F5E',
  errorDim: 'rgba(244, 63, 94, 0.12)',
  textPrimary: '#F1F5F9',
  textSecondary: '#94A3B8',
  textTertiary: '#475569',
  textMuted: '#334155',
  border: 'rgba(148, 163, 184, 0.08)',
  borderLight: 'rgba(148, 163, 184, 0.04)',
  borderAccent: 'rgba(0, 229, 255, 0.15)',
  white10: 'rgba(255, 255, 255, 0.10)',
  white05: 'rgba(255, 255, 255, 0.05)',
  white02: 'rgba(255, 255, 255, 0.02)',
};

export const Spacing = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32, xxl: 48 };
export const Radius = { xs: 6, sm: 10, md: 16, lg: 20, xl: 28, full: 9999 };

export const Fonts = {
  mono: Platform.select({ ios: 'Menlo', default: 'monospace' }),
};

export const Timing = {
  fast: 150,
  normal: 250,
  slow: 400,
  spring: { damping: 15, stiffness: 150 },
  springBouncy: { damping: 12, stiffness: 120 },
};

export const GlassStyle = StyleSheet.create({
  card: {
    backgroundColor: Colors.surfaceGlass,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.lg,
    overflow: 'hidden',
  },
  cardElevated: {
    backgroundColor: Colors.surfaceElevated,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.lg,
    overflow: 'hidden',
  },
  input: {
    backgroundColor: 'rgba(15, 20, 30, 0.8)',
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.md,
    height: 52,
    color: Colors.textPrimary,
    fontSize: 16,
  },
});

export const formatCurrency = (amount: number): string => {
  return amount.toFixed(2).replace('.', ',') + ' \u20AC';
};

export const formatDate = (iso: string): string => {
  if (!iso) return '';
  const d = new Date(iso);
  if (isNaN(d.getTime())) {
    const parts = iso.split('-');
    if (parts.length === 3) return `${parts[2]}.${parts[1]}.${parts[0]}`;
    return iso;
  }
  return `${d.getDate().toString().padStart(2, '0')}.${(d.getMonth() + 1).toString().padStart(2, '0')}.${d.getFullYear()}`;
};

export const formatTime = (iso: string): string => {
  if (!iso) return '';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '';
  return `${d.getHours().toString().padStart(2, '0')}:${d.getMinutes().toString().padStart(2, '0')}`;
};
