import React, { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ActivityIndicator, Vibration } from 'react-native';
import { useRouter } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Spacing, Radius, Fonts } from '@/src/theme';

export default function Index() {
  const router = useRouter();
  const [checking, setChecking] = useState(true);
  const [pinRequired, setPinRequired] = useState(false);
  const [storedPin, setStoredPin] = useState('');
  const [enteredPin, setEnteredPin] = useState('');
  const [error, setError] = useState(false);

  useEffect(() => {
    checkPin();
  }, []);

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
        setTimeout(() => setEnteredPin(''), 300);
      }
    }
  };

  const handleDelete = () => {
    setEnteredPin(prev => prev.slice(0, -1));
    setError(false);
  };

  if (checking) {
    return (
      <View style={styles.container}>
        <ActivityIndicator size="large" color={Colors.primary} />
      </View>
    );
  }

  if (!pinRequired) return null;

  const keys = ['1','2','3','4','5','6','7','8','9','','0','del'];

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Ionicons name="calculator" size={48} color={Colors.primary} />
        <Text style={styles.title}>Rechner</Text>
        <Text style={styles.subtitle}>PIN eingeben</Text>
      </View>

      <View testID="pin-dots" style={styles.dotsRow}>
        {[0, 1, 2, 3].map(i => (
          <View
            key={i}
            style={[
              styles.dot,
              i < enteredPin.length && styles.dotFilled,
              error && styles.dotError,
            ]}
          />
        ))}
      </View>

      {error && <Text style={styles.errorText}>Falscher PIN</Text>}

      <View style={styles.numpad}>
        {keys.map((key, idx) => (
          <TouchableOpacity
            key={idx}
            testID={`pin-key-${key}`}
            style={[styles.numKey, !key && styles.numKeyEmpty]}
            onPress={() => {
              if (key === 'del') handleDelete();
              else if (key) handleDigit(key);
            }}
            disabled={!key}
            activeOpacity={0.6}
          >
            {key === 'del' ? (
              <Ionicons name="backspace-outline" size={28} color={Colors.textSecondary} />
            ) : (
              <Text style={styles.numKeyText}>{key}</Text>
            )}
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.xl,
  },
  header: {
    alignItems: 'center',
    marginBottom: Spacing.xxl,
  },
  title: {
    fontSize: 32,
    fontWeight: '700',
    color: Colors.textPrimary,
    marginTop: Spacing.md,
  },
  subtitle: {
    fontSize: 16,
    color: Colors.textSecondary,
    marginTop: Spacing.sm,
  },
  dotsRow: {
    flexDirection: 'row',
    gap: Spacing.md,
    marginBottom: Spacing.lg,
  },
  dot: {
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: Colors.textTertiary,
    backgroundColor: 'transparent',
  },
  dotFilled: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  dotError: {
    backgroundColor: Colors.error,
    borderColor: Colors.error,
  },
  errorText: {
    color: Colors.error,
    fontSize: 14,
    marginBottom: Spacing.md,
  },
  numpad: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    width: 280,
    justifyContent: 'center',
  },
  numKey: {
    width: 80,
    height: 80,
    margin: 6,
    borderRadius: Radius.full,
    backgroundColor: Colors.surfaceGlass,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  numKeyEmpty: {
    backgroundColor: 'transparent',
    borderWidth: 0,
  },
  numKeyText: {
    fontSize: 28,
    fontWeight: '500',
    color: Colors.textPrimary,
  },
});
