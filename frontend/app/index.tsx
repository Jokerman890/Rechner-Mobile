import React, { useEffect, useState } from 'react';
import { View, Text, Pressable, StyleSheet, ActivityIndicator, Vibration } from 'react-native';
import Animated, {
  useSharedValue, useAnimatedStyle, withSpring, withRepeat,
  withTiming, withSequence, withDelay, FadeIn, FadeInDown, ZoomIn,
} from 'react-native-reanimated';
import { useRouter } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { Colors, Spacing, Radius, Fonts, Timing } from '@/src/theme';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export default function LockScreen() {
  const router = useRouter();
  const [checking, setChecking] = useState(true);
  const [pinRequired, setPinRequired] = useState(false);
  const [storedPin, setStoredPin] = useState('');
  const [enteredPin, setEnteredPin] = useState('');
  const [error, setError] = useState(false);
  const glowOpacity = useSharedValue(0.3);
  const shakeX = useSharedValue(0);

  useEffect(() => {
    checkPin();
    glowOpacity.value = withRepeat(withTiming(0.7, { duration: 2500 }), -1, true);
  }, []);

  const glowStyle = useAnimatedStyle(() => ({ opacity: glowOpacity.value }));
  const shakeStyle = useAnimatedStyle(() => ({ transform: [{ translateX: shakeX.value }] }));

  const checkPin = async () => {
    try {
      const enabled = await AsyncStorage.getItem('pin_enabled');
      const pin = await AsyncStorage.getItem('app_pin');
      if (enabled === 'true' && pin) {
        setStoredPin(pin);
        setPinRequired(true);
        setChecking(false);
      } else {
        router.replace('/(tabs)');
      }
    } catch {
      router.replace('/(tabs)');
    }
  };

  const handleDigit = (digit: string) => {
    if (enteredPin.length >= 4) return;
    const newPin = enteredPin + digit;
    setError(false);
    setEnteredPin(newPin);
    if (newPin.length === 4) {
      if (newPin === storedPin) {
        router.replace('/(tabs)');
      } else {
        Vibration.vibrate(200);
        setError(true);
        shakeX.value = withSequence(
          withTiming(-12, { duration: 50 }), withTiming(12, { duration: 50 }),
          withTiming(-8, { duration: 50 }), withTiming(8, { duration: 50 }),
          withTiming(0, { duration: 50 })
        );
        setTimeout(() => setEnteredPin(''), 400);
      }
    }
  };

  const handleDelete = () => {
    setEnteredPin(prev => prev.slice(0, -1));
    setError(false);
  };

  if (checking) {
    return <View style={s.container}><ActivityIndicator size="large" color={Colors.primary} /></View>;
  }
  if (!pinRequired) return null;

  const keys = ['1','2','3','4','5','6','7','8','9','','0','del'];

  return (
    <View style={s.container}>
      {/* Ambient glow */}
      <Animated.View style={[s.glowOrb, glowStyle]} />

      <Animated.View entering={ZoomIn.delay(100).springify()} style={s.iconWrap}>
        <LinearGradient colors={[Colors.primary, Colors.secondary]} style={s.iconGrad}>
          <Ionicons name="calculator" size={36} color={Colors.background} />
        </LinearGradient>
      </Animated.View>

      <Animated.Text entering={FadeIn.delay(200)} style={s.title}>Rechner</Animated.Text>
      <Animated.Text entering={FadeIn.delay(300)} style={s.subtitle}>PIN eingeben</Animated.Text>

      <Animated.View entering={FadeIn.delay(400)} style={[s.dotsRow, shakeStyle]}>
        {[0, 1, 2, 3].map(i => (
          <View key={i} style={[s.dot, i < enteredPin.length && s.dotFilled, error && s.dotError]} />
        ))}
      </Animated.View>

      {error && <Animated.Text entering={FadeIn} style={s.errorText}>Falscher PIN</Animated.Text>}

      <Animated.View entering={FadeInDown.delay(500).springify()} style={s.numpad}>
        {keys.map((key, idx) => {
          const scale = useSharedValue(1);
          const animStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
          return (
            <AnimatedPressable
              key={idx}
              testID={`pin-key-${key}`}
              style={[animStyle, s.numKey, !key && s.numKeyEmpty]}
              onPressIn={() => { if (key) scale.value = withSpring(0.9, Timing.spring); }}
              onPressOut={() => { scale.value = withSpring(1, Timing.spring); }}
              onPress={() => { if (key === 'del') handleDelete(); else if (key) handleDigit(key); }}
              disabled={!key}
            >
              {key === 'del' ? (
                <Ionicons name="backspace-outline" size={26} color={Colors.textSecondary} />
              ) : (
                <Text style={s.numKeyText}>{key}</Text>
              )}
            </AnimatedPressable>
          );
        })}
      </Animated.View>
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background, alignItems: 'center', justifyContent: 'center', paddingHorizontal: Spacing.xl },
  glowOrb: { position: 'absolute', width: 300, height: 300, borderRadius: 150, top: '15%', backgroundColor: Colors.primaryGlow },
  iconWrap: { marginBottom: Spacing.lg },
  iconGrad: { width: 72, height: 72, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 30, fontWeight: '800', color: Colors.textPrimary, letterSpacing: 1 },
  subtitle: { fontSize: 15, color: Colors.textSecondary, marginTop: Spacing.xs, marginBottom: Spacing.xl },
  dotsRow: { flexDirection: 'row', gap: Spacing.lg, marginBottom: Spacing.md },
  dot: { width: 14, height: 14, borderRadius: 7, borderWidth: 2, borderColor: Colors.textTertiary, backgroundColor: 'transparent' },
  dotFilled: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  dotError: { backgroundColor: Colors.error, borderColor: Colors.error },
  errorText: { color: Colors.error, fontSize: 14, marginBottom: Spacing.sm },
  numpad: { flexDirection: 'row', flexWrap: 'wrap', width: 270, justifyContent: 'center', marginTop: Spacing.md },
  numKey: { width: 76, height: 76, margin: 6, borderRadius: 38, backgroundColor: Colors.surfaceGlass, borderWidth: 1, borderColor: Colors.border, alignItems: 'center', justifyContent: 'center' },
  numKeyEmpty: { backgroundColor: 'transparent', borderWidth: 0 },
  numKeyText: { fontSize: 26, fontWeight: '500', color: Colors.textPrimary },
});
