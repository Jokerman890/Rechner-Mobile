import React, { useState, useEffect } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, TextInput, Pressable,
  Alert, StyleSheet, Switch, Modal,
} from 'react-native';
import Animated, { FadeIn, FadeInDown, useSharedValue, useAnimatedStyle, withSpring } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { api } from '@/src/api';
import { Colors, Spacing, Radius, Timing } from '@/src/theme';
import { PrimaryButton, SectionHeader, AccentLine } from '@/src/components';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

function SettingRow({ icon, iconColor, iconBg, label, desc, right, testID, onPress, delay }: any) {
  const scale = useSharedValue(1);
  const animStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  const content = (
    <View style={s.settingRow}>
      <View style={[s.settingIcon, { backgroundColor: iconBg }]}>
        <Ionicons name={icon} size={20} color={iconColor} />
      </View>
      <View style={s.settingInfo}>
        <Text style={s.settingLabel}>{label}</Text>
        {desc && <Text style={s.settingDesc}>{desc}</Text>}
      </View>
      {right}
    </View>
  );

  if (onPress) {
    return (
      <Animated.View entering={FadeInDown.delay(delay || 0)}>
        <AnimatedPressable
          testID={testID}
          style={animStyle}
          onPressIn={() => { scale.value = withSpring(0.98, Timing.spring); }}
          onPressOut={() => { scale.value = withSpring(1, Timing.spring); }}
          onPress={onPress}
        >
          {content}
        </AnimatedPressable>
      </Animated.View>
    );
  }

  return <Animated.View entering={FadeInDown.delay(delay || 0)}>{content}</Animated.View>;
}

export default function EinstellungenScreen() {
  const [pinEnabled, setPinEnabled] = useState(false);
  const [showPinSetup, setShowPinSetup] = useState(false);
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [privacyMode, setPrivacyMode] = useState(false);
  const [demoLoading, setDemoLoading] = useState(false);

  useEffect(() => { loadSettings(); }, []);
  const loadSettings = async () => {
    const enabled = await AsyncStorage.getItem('pin_enabled');
    const pin = await AsyncStorage.getItem('app_pin');
    const privacy = await AsyncStorage.getItem('privacy_mode');
    setPinEnabled(enabled === 'true' && !!pin);
    setPrivacyMode(privacy === 'true');
  };

  const togglePin = async (val: boolean) => {
    if (val) { setShowPinSetup(true); }
    else {
      await AsyncStorage.removeItem('pin_enabled');
      await AsyncStorage.removeItem('app_pin');
      setPinEnabled(false);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }
  };

  const savePin = async () => {
    if (newPin.length !== 4) { Alert.alert('Fehler', 'PIN muss 4 Ziffern haben'); return; }
    if (newPin !== confirmPin) { Alert.alert('Fehler', 'PINs stimmen nicht überein'); return; }
    await AsyncStorage.setItem('app_pin', newPin);
    await AsyncStorage.setItem('pin_enabled', 'true');
    setPinEnabled(true);
    setShowPinSetup(false);
    setNewPin(''); setConfirmPin('');
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    Alert.alert('Erfolg', 'PIN wurde gesetzt');
  };

  const togglePrivacy = async (val: boolean) => {
    await AsyncStorage.setItem('privacy_mode', val ? 'true' : 'false');
    setPrivacyMode(val);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  const loadDemo = async () => {
    setDemoLoading(true);
    try {
      const r = await api.loadDemoData();
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      Alert.alert('Erfolg', `${r.products} Produkte, ${r.debts} Schulden, ${r.sales} Verkäufe geladen`);
    } catch (e: any) { Alert.alert('Fehler', e.message); }
    finally { setDemoLoading(false); }
  };

  const deleteAll = () => {
    Alert.alert('Alle Daten löschen?', 'Diese Aktion kann nicht rückgängig gemacht werden.', [
      { text: 'Abbrechen', style: 'cancel' },
      { text: 'Löschen', style: 'destructive', onPress: async () => {
        try {
          await api.deleteAllData();
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
          Alert.alert('Erfolg', 'Alle Daten wurden gelöscht');
        } catch (e: any) { Alert.alert('Fehler', e.message); }
      }},
    ]);
  };

  return (
    <SafeAreaView style={s.container} edges={['top']}>
      <ScrollView contentContainerStyle={s.content} showsVerticalScrollIndicator={false}>
        <Animated.Text entering={FadeIn} style={s.title}>Einstellungen</Animated.Text>

        {/* Security */}
        <SectionHeader title="Sicherheit" />
        <Animated.View entering={FadeInDown.delay(80)} style={s.card}>
          <SettingRow
            icon="lock-closed-outline" iconColor={Colors.primary} iconBg={Colors.primaryDim}
            label="PIN-Sperre" desc="App mit PIN schützen"
            right={
              <Switch testID="pin-toggle" value={pinEnabled} onValueChange={togglePin}
                trackColor={{ false: Colors.textMuted, true: Colors.primaryDim }}
                thumbColor={pinEnabled ? Colors.primary : Colors.textTertiary}
              />
            }
          />
          {pinEnabled && (
            <TouchableOpacity testID="change-pin-btn" style={s.subRow} onPress={() => setShowPinSetup(true)}>
              <Text style={s.subRowText}>PIN ändern</Text>
              <Ionicons name="chevron-forward" size={16} color={Colors.textTertiary} />
            </TouchableOpacity>
          )}
        </Animated.View>

        {/* Privacy */}
        <SectionHeader title="Datenschutz" />
        <Animated.View entering={FadeInDown.delay(120)} style={s.card}>
          <SettingRow
            icon="eye-off-outline" iconColor={Colors.secondary} iconBg={Colors.secondaryDim}
            label="Privat-Modus" desc="Beträge ausblenden"
            right={
              <Switch testID="privacy-toggle" value={privacyMode} onValueChange={togglePrivacy}
                trackColor={{ false: Colors.textMuted, true: Colors.secondaryDim }}
                thumbColor={privacyMode ? Colors.secondary : Colors.textTertiary}
              />
            }
          />
        </Animated.View>

        {/* Data */}
        <SectionHeader title="Daten" />
        <Animated.View entering={FadeInDown.delay(160)} style={s.card}>
          <SettingRow testID="load-demo-btn" delay={160}
            icon="download-outline" iconColor={Colors.success} iconBg={Colors.successDim}
            label="Demo-Daten laden" desc="Produkte, Schulden, Verkäufe"
            right={<Ionicons name="chevron-forward" size={16} color={Colors.textTertiary} />}
            onPress={loadDemo}
          />
          <View style={s.divider} />
          <SettingRow testID="delete-data-btn" delay={200}
            icon="trash-outline" iconColor={Colors.error} iconBg={Colors.errorDim}
            label="Alle Daten löschen" desc="Unwiderruflich"
            right={<Ionicons name="chevron-forward" size={16} color={Colors.textTertiary} />}
            onPress={deleteAll}
          />
        </Animated.View>

        {/* About */}
        <SectionHeader title="Über" />
        <Animated.View entering={FadeInDown.delay(240)} style={s.card}>
          <View style={s.aboutRow}>
            <LinearGradient colors={[Colors.primary, Colors.secondary]} style={s.appIconSmall}>
              <Ionicons name="calculator" size={20} color="#FFF" />
            </LinearGradient>
            <View>
              <Text style={s.aboutName}>Rechner</Text>
              <Text style={s.aboutVersion}>Version 1.0 — Kassen-App</Text>
            </View>
          </View>
        </Animated.View>

        <View style={{ height: 120 }} />
      </ScrollView>

      {/* PIN Setup Modal */}
      <Modal visible={showPinSetup} animationType="slide" transparent>
        <View style={s.overlay}>
          <View style={s.sheet}>
            <View style={s.handle} />
            <View style={s.sheetHeader}>
              <Text style={s.sheetTitle}>{pinEnabled ? 'PIN ändern' : 'PIN einrichten'}</Text>
              <TouchableOpacity testID="close-pin-modal" onPress={() => { setShowPinSetup(false); setNewPin(''); setConfirmPin(''); }}>
                <Ionicons name="close" size={24} color={Colors.textSecondary} />
              </TouchableOpacity>
            </View>
            <View style={s.pinForm}>
              <Text style={s.label}>Neuer PIN (4 Ziffern)</Text>
              <TextInput testID="new-pin-input" style={s.pinInput} value={newPin} onChangeText={setNewPin}
                keyboardType="number-pad" maxLength={4} secureTextEntry
                placeholderTextColor={Colors.textTertiary} placeholder="----"
              />
              <Text style={s.label}>PIN bestätigen</Text>
              <TextInput testID="confirm-pin-input" style={s.pinInput} value={confirmPin} onChangeText={setConfirmPin}
                keyboardType="number-pad" maxLength={4} secureTextEntry
                placeholderTextColor={Colors.textTertiary} placeholder="----"
              />
              <PrimaryButton testID="save-pin-btn" title="PIN speichern" onPress={savePin} />
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  content: { padding: 20 },
  title: { fontSize: 28, fontWeight: '800', color: Colors.textPrimary, letterSpacing: -0.5, marginBottom: 4 },
  card: { backgroundColor: Colors.surfaceGlass, borderRadius: Radius.lg, borderWidth: 1, borderColor: Colors.border, overflow: 'hidden', marginBottom: 8 },
  settingRow: { flexDirection: 'row', alignItems: 'center', padding: 16, gap: 14 },
  settingIcon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  settingInfo: { flex: 1 },
  settingLabel: { color: Colors.textPrimary, fontSize: 16, fontWeight: '600' },
  settingDesc: { color: Colors.textTertiary, fontSize: 12, marginTop: 2 },
  subRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12, borderTopWidth: 1, borderTopColor: Colors.border },
  subRowText: { color: Colors.primary, fontSize: 14, fontWeight: '600' },
  divider: { height: 1, backgroundColor: Colors.border, marginHorizontal: 16 },
  aboutRow: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16 },
  appIconSmall: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  aboutName: { color: Colors.textPrimary, fontSize: 17, fontWeight: '700' },
  aboutVersion: { color: Colors.textTertiary, fontSize: 13, marginTop: 2 },
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: Colors.surface, borderTopLeftRadius: Radius.xl, borderTopRightRadius: Radius.xl, paddingBottom: 40 },
  handle: { width: 36, height: 4, borderRadius: 2, backgroundColor: Colors.textTertiary, alignSelf: 'center', marginTop: 10, marginBottom: 8 },
  sheetHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingBottom: 14, borderBottomWidth: 1, borderBottomColor: Colors.border },
  sheetTitle: { fontSize: 20, fontWeight: '800', color: Colors.textPrimary },
  pinForm: { padding: 20 },
  label: { color: Colors.textSecondary, fontSize: 13, fontWeight: '600', marginTop: 16, marginBottom: 6 },
  pinInput: { backgroundColor: 'rgba(15, 20, 30, 0.8)', borderRadius: Radius.md, borderWidth: 1, borderColor: Colors.border, paddingHorizontal: 16, height: 60, color: Colors.textPrimary, fontSize: 30, textAlign: 'center', letterSpacing: 14, fontFamily: 'monospace' },
});
