import { Platform } from 'react-native';

export const Colors = {
  background: '#050505',
  surface: '#121212',
  surfaceGlass: 'rgba(30, 30, 30, 0.6)',
  surfaceLight: 'rgba(255, 255, 255, 0.05)',
  primary: '#00F0FF',
  primaryGlow: 'rgba(0, 240, 255, 0.4)',
  primaryDim: 'rgba(0, 240, 255, 0.15)',
  secondary: '#7000FF',
  secondaryGlow: 'rgba(112, 0, 255, 0.4)',
  success: '#00FF94',
  successDim: 'rgba(0, 255, 148, 0.15)',
  warning: '#FFD600',
  warningDim: 'rgba(255, 214, 0, 0.15)',
  error: '#FF0055',
  errorDim: 'rgba(255, 0, 85, 0.15)',
  textPrimary: '#FFFFFF',
  textSecondary: '#A1A1AA',
  textTertiary: '#52525B',
  border: 'rgba(255, 255, 255, 0.1)',
  borderLight: 'rgba(255, 255, 255, 0.05)',
};

export const Spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
};

export const Radius = {
  sm: 8,
  md: 16,
  lg: 24,
  full: 9999,
};

export const Fonts = {
  mono: Platform.select({ ios: 'Courier', default: 'monospace' }),
  regular: Platform.select({ ios: 'System', default: 'sans-serif' }),
};

export const GlassStyle = {
  backgroundColor: Colors.surfaceGlass,
  borderWidth: 1,
  borderColor: Colors.border,
  borderRadius: Radius.md,
};

export const formatCurrency = (amount: number): string => {
  return amount.toFixed(2).replace('.', ',') + ' €';
};

export const formatDate = (isoString: string): string => {
  if (!isoString) return '';
  const d = new Date(isoString);
  if (isNaN(d.getTime())) return isoString;
  return `${d.getDate().toString().padStart(2, '0')}.${(d.getMonth() + 1).toString().padStart(2, '0')}.${d.getFullYear()}`;
};

export const formatTime = (isoString: string): string => {
  if (!isoString) return '';
  const d = new Date(isoString);
  if (isNaN(d.getTime())) return '';
  return `${d.getHours().toString().padStart(2, '0')}:${d.getMinutes().toString().padStart(2, '0')}`;
};
