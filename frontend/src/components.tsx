import React from 'react';
import { StyleSheet, ViewStyle, Pressable, View, Text } from 'react-native';
import Animated, {
  useSharedValue, useAnimatedStyle, withSpring,
  FadeIn, FadeInDown, FadeInUp,
} from 'react-native-reanimated';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { Colors, Spacing, Radius, Timing } from './theme';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

// ─── Glass Card ───
interface GlassCardProps {
  children: React.ReactNode;
  style?: ViewStyle | ViewStyle[];
  blur?: boolean;
  intensity?: number;
  entering?: any;
  borderAccent?: boolean;
}

export function GlassCard({ children, style, blur, intensity = 25, entering, borderAccent }: GlassCardProps) {
  const content = blur ? (
    <BlurView intensity={intensity} tint="dark" style={[styles.glassBase, borderAccent && styles.borderAccent, style]}>
      {children}
    </BlurView>
  ) : (
    <View style={[styles.glassBase, borderAccent && styles.borderAccent, style]}>
      {children}
    </View>
  );

  if (entering) {
    return <Animated.View entering={entering}>{content}</Animated.View>;
  }
  return content;
}

// ─── Pressable Glass Card ───
interface PressableGlassProps {
  children: React.ReactNode;
  onPress: () => void;
  style?: ViewStyle | ViewStyle[];
  testID?: string;
  entering?: any;
  disabled?: boolean;
}

export function PressableGlass({ children, onPress, style, testID, entering, disabled }: PressableGlassProps) {
  const scale = useSharedValue(1);
  const animStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const inner = (
    <AnimatedPressable
      testID={testID}
      style={[animStyle, styles.glassBase, style]}
      onPressIn={() => { scale.value = withSpring(0.965, Timing.spring); }}
      onPressOut={() => { scale.value = withSpring(1, Timing.spring); }}
      onPress={onPress}
      disabled={disabled}
    >
      {children}
    </AnimatedPressable>
  );

  if (entering) {
    return <Animated.View entering={entering}>{inner}</Animated.View>;
  }
  return inner;
}

// ─── Primary Button ───
interface PrimaryBtnProps {
  title: string;
  onPress: () => void;
  testID?: string;
  icon?: React.ReactNode;
  variant?: 'primary' | 'success' | 'error' | 'glass';
  disabled?: boolean;
  compact?: boolean;
}

export function PrimaryButton({ title, onPress, testID, icon, variant = 'primary', disabled, compact }: PrimaryBtnProps) {
  const scale = useSharedValue(1);
  const animStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const bg = variant === 'success' ? Colors.success
    : variant === 'error' ? Colors.error
    : variant === 'glass' ? Colors.surfaceGlass
    : Colors.primary;

  const textColor = variant === 'glass' ? Colors.textPrimary : Colors.background;

  return (
    <AnimatedPressable
      testID={testID}
      style={[animStyle, styles.primaryBtn, { backgroundColor: bg }, compact && styles.primaryBtnCompact, disabled && styles.disabled]}
      onPressIn={() => { scale.value = withSpring(0.97, Timing.spring); }}
      onPressOut={() => { scale.value = withSpring(1, Timing.spring); }}
      onPress={onPress}
      disabled={disabled}
    >
      {icon}
      <Text style={[styles.primaryBtnText, { color: textColor }]}>{title}</Text>
    </AnimatedPressable>
  );
}

// ─── Status Badge ───
export function StatusBadge({ label, color }: { label: string; color: string }) {
  return (
    <View style={[styles.badge, { backgroundColor: color + '18', borderColor: color + '30' }]}>
      <View style={[styles.badgeDot, { backgroundColor: color }]} />
      <Text style={[styles.badgeText, { color }]}>{label}</Text>
    </View>
  );
}

// ─── Empty State ───
export function EmptyState({ icon, title, subtitle }: { icon: React.ReactNode; title: string; subtitle?: string }) {
  return (
    <Animated.View entering={FadeIn.delay(200)} style={styles.emptyState}>
      {icon}
      <Text style={styles.emptyTitle}>{title}</Text>
      {subtitle && <Text style={styles.emptySub}>{subtitle}</Text>}
    </Animated.View>
  );
}

// ─── Section Header ───
export function SectionHeader({ title, right }: { title: string; right?: React.ReactNode }) {
  return (
    <View style={styles.sectionHeader}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {right}
    </View>
  );
}

// ─── Gradient Accent Line ───
export function AccentLine() {
  return (
    <LinearGradient
      colors={[Colors.primary, Colors.secondary]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 0 }}
      style={styles.accentLine}
    />
  );
}

const styles = StyleSheet.create({
  glassBase: {
    backgroundColor: Colors.surfaceGlass,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.lg,
    overflow: 'hidden',
  },
  borderAccent: {
    borderColor: Colors.borderAccent,
  },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    height: 56,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.xl,
  },
  primaryBtnCompact: {
    height: 44,
    paddingHorizontal: Spacing.md,
  },
  primaryBtnText: {
    fontSize: 17,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  disabled: {
    opacity: 0.5,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    paddingHorizontal: Spacing.sm + 2,
    paddingVertical: Spacing.xs,
    borderRadius: Radius.full,
    borderWidth: 1,
  },
  badgeDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  badgeText: {
    fontSize: 12,
    fontWeight: '600',
  },
  emptyState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.md,
    paddingHorizontal: Spacing.xl,
  },
  emptyTitle: {
    color: Colors.textSecondary,
    fontSize: 17,
    fontWeight: '600',
    textAlign: 'center',
  },
  emptySub: {
    color: Colors.textTertiary,
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.sm,
    marginTop: Spacing.lg,
  },
  sectionTitle: {
    color: Colors.textTertiary,
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 1.5,
  },
  accentLine: {
    height: 2,
    borderRadius: 1,
  },
});
