import React, { useState, useEffect } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, TextInput,
  Alert, StyleSheet, Platform, Switch, Modal,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { api } from '@/src/api';
import { Colors, Spacing, Radius } from '@/src/theme';

export default function EinstellungenScreen() {
  const [pinEnabled, setPinEnabled] = useState(false);
  const [currentPin, setCurrentPin] = useState('');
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
    setCurrentPin(pin || '');
    setPrivacyMode(privacy === 'true');
  };

  const togglePin = async (value: boolean) => {
    if (value) {
      setShowPinSetup(true);
    } else {
      await AsyncStorage.removeItem('pin_enabled');
      await AsyncStorage.removeItem('app_pin');
      setPinEnabled(false);
      setCurrentPin('');
    }
  };

  const savePin = async () => {
    if (newPin.length !== 4) {
      Alert.alert('Fehler', 'PIN muss 4 Ziffern haben');
      return;
    }
    if (newPin !== confirmPin) {
      Alert.alert('Fehler', 'PINs stimmen nicht überein');
      return;
    }
    await AsyncStorage.setItem('app_pin', newPin);
    await AsyncStorage.setItem('pin_enabled', 'true');
    setPinEnabled(true);
    setCurrentPin(newPin);
    setShowPinSetup(false);
    setNewPin('');
    setConfirmPin('');
    Alert.alert('Erfolg', 'PIN wurde gesetzt');
  };

  const togglePrivacy = async (value: boolean) => {
    await AsyncStorage.setItem('privacy_mode', value ? 'true' : 'false');
    setPrivacyMode(value);
  };

  const loadDemoData = async () => {
    setDemoLoading(true);
    try {
      const result = await api.loadDemoData();
      Alert.alert('Erfolg', `${result.products} Produkte, ${result.debts} Schulden, ${result.sales} Verkäufe geladen`);
    } catch (e: any) {
      Alert.alert('Fehler', e.message);
    } finally { setDemoLoading(false); }
  };

  const deleteAllData = () => {
    Alert.alert(
      'Alle Daten löschen?',
      'Diese Aktion kann nicht rückgängig gemacht werden!',
      [
        { text: 'Abbrechen', style: 'cancel' },
        { text: 'Löschen', style: 'destructive', onPress: async () => {
          try {
            await api.deleteAllData();
            Alert.alert('Erfolg', 'Alle Daten wurden gelöscht');
          } catch (e: any) {
            Alert.alert('Fehler', e.message);
          }
        }},
      ]
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Text style={styles.screenTitle}>Einstellungen</Text>

        {/* Security */}
        <Text style={styles.sectionTitle}>Sicherheit</Text>
        <View style={styles.card}>
          <View style={styles.settingRow}>
            <View style={styles.settingInfo}>
              <Ionicons name="lock-closed-outline" size={22} color={Colors.primary} />
              <View>
                <Text style={styles.settingLabel}>PIN-Sperre</Text>
                <Text style={styles.settingDesc}>App mit PIN schützen</Text>
              </View>
            </View>
            <Switch
              testID="pin-toggle"
              value={pinEnabled}
              onValueChange={togglePin}
              trackColor={{ false: Colors.textTertiary, true: Colors.primaryDim }}
              thumbColor={pinEnabled ? Colors.primary : Colors.textSecondary}
            />
          </View>
          {pinEnabled && (
            <TouchableOpacity testID="change-pin-btn" style={styles.subAction} onPress={() => setShowPinSetup(true)}>
              <Text style={styles.subActionText}>PIN ändern</Text>
              <Ionicons name="chevron-forward" size={16} color={Colors.textTertiary} />
            </TouchableOpacity>
          )}
        </View>

        {/* Privacy */}
        <Text style={styles.sectionTitle}>Datenschutz</Text>
        <View style={styles.card}>
          <View style={styles.settingRow}>
            <View style={styles.settingInfo}>
              <Ionicons name="eye-off-outline" size={22} color={Colors.secondary} />
              <View>
                <Text style={styles.settingLabel}>Privat-Modus</Text>
                <Text style={styles.settingDesc}>Beträge ausblenden</Text>
              </View>
            </View>
            <Switch
              testID="privacy-toggle"
              value={privacyMode}
              onValueChange={togglePrivacy}
              trackColor={{ false: Colors.textTertiary, true: Colors.secondaryGlow }}
              thumbColor={privacyMode ? Colors.secondary : Colors.textSecondary}
            />
          </View>
        </View>

        {/* Demo Data */}
        <Text style={styles.sectionTitle}>Daten</Text>
        <View style={styles.card}>
          <TouchableOpacity testID="load-demo-btn" style={styles.dataBtn} onPress={loadDemoData} disabled={demoLoading}>
            <Ionicons name="download-outline" size={22} color={Colors.success} />
            <View style={{ flex: 1 }}>
              <Text style={styles.dataBtnLabel}>Demo-Daten laden</Text>
              <Text style={styles.dataBtnDesc}>Produkte, Schulden und Verkäufe</Text>
            </View>
            <Ionicons name="chevron-forward" size={16} color={Colors.textTertiary} />
          </TouchableOpacity>
          <View style={styles.divider} />
          <TouchableOpacity testID="delete-data-btn" style={styles.dataBtn} onPress={deleteAllData}>
            <Ionicons name="trash-outline" size={22} color={Colors.error} />
            <View style={{ flex: 1 }}>
              <Text style={[styles.dataBtnLabel, { color: Colors.error }]}>Alle Daten löschen</Text>
              <Text style={styles.dataBtnDesc}>Unwiderruflich</Text>
            </View>
            <Ionicons name="chevron-forward" size={16} color={Colors.textTertiary} />
          </TouchableOpacity>
        </View>

        {/* About */}
        <Text style={styles.sectionTitle}>Über</Text>
        <View style={styles.card}>
          <View style={styles.aboutRow}>
            <Text style={styles.aboutLabel}>App</Text>
            <Text style={styles.aboutValue}>Rechner v1.0</Text>
          </View>
          <View style={styles.divider} />
          <View style={styles.aboutRow}>
            <Text style={styles.aboutLabel}>Zweck</Text>
            <Text style={styles.aboutValue}>Kassen-App für Kleinunternehmer</Text>
          </View>
        </View>

        <View style={{ height: 100 }} />
      </ScrollView>

      {/* PIN Setup Modal */}
      <Modal visible={showPinSetup} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHandle} />
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{pinEnabled ? 'PIN ändern' : 'PIN einrichten'}</Text>
              <TouchableOpacity testID="close-pin-modal" onPress={() => { setShowPinSetup(false); setNewPin(''); setConfirmPin(''); }}>
                <Ionicons name="close" size={24} color={Colors.textSecondary} />
              </TouchableOpacity>
            </View>
            <View style={styles.pinForm}>
              <Text style={styles.label}>Neuer PIN (4 Ziffern)</Text>
              <TextInput
                testID="new-pin-input"
                style={styles.pinInput}
                value={newPin}
                onChangeText={setNewPin}
                keyboardType="number-pad"
                maxLength={4}
                secureTextEntry
                placeholderTextColor={Colors.textTertiary}
                placeholder="••••"
              />
              <Text style={styles.label}>PIN bestätigen</Text>
              <TextInput
                testID="confirm-pin-input"
                style={styles.pinInput}
                value={confirmPin}
                onChangeText={setConfirmPin}
                keyboardType="number-pad"
                maxLength={4}
                secureTextEntry
                placeholderTextColor={Colors.textTertiary}
                placeholder="••••"
              />
              <TouchableOpacity testID="save-pin-btn" style={styles.primaryBtn} onPress={savePin}>
                <Text style={styles.primaryBtnText}>PIN speichern</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  content: { padding: Spacing.md },
  screenTitle: { fontSize: 28, fontWeight: '700', color: Colors.textPrimary, marginBottom: Spacing.lg },
  sectionTitle: { color: Colors.textSecondary, fontSize: 12, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 1, marginBottom: Spacing.sm, marginTop: Spacing.md },
  card: { backgroundColor: Colors.surfaceGlass, borderRadius: Radius.md, borderWidth: 1, borderColor: Colors.border, overflow: 'hidden', marginBottom: Spacing.sm },
  settingRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: Spacing.md },
  settingInfo: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, flex: 1 },
  settingLabel: { color: Colors.textPrimary, fontSize: 16, fontWeight: '500' },
  settingDesc: { color: Colors.textTertiary, fontSize: 12 },
  subAction: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: Spacing.md, paddingVertical: Spacing.sm, borderTopWidth: 1, borderTopColor: Colors.border },
  subActionText: { color: Colors.primary, fontSize: 14 },
  dataBtn: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, padding: Spacing.md },
  dataBtnLabel: { color: Colors.textPrimary, fontSize: 16, fontWeight: '500' },
  dataBtnDesc: { color: Colors.textTertiary, fontSize: 12 },
  divider: { height: 1, backgroundColor: Colors.border, marginHorizontal: Spacing.md },
  aboutRow: { flexDirection: 'row', justifyContent: 'space-between', padding: Spacing.md },
  aboutLabel: { color: Colors.textSecondary, fontSize: 14 },
  aboutValue: { color: Colors.textPrimary, fontSize: 14 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.7)', justifyContent: 'flex-end' },
  modalSheet: { backgroundColor: Colors.surface, borderTopLeftRadius: Radius.lg, borderTopRightRadius: Radius.lg, paddingBottom: Spacing.xxl },
  modalHandle: { width: 40, height: 4, borderRadius: 2, backgroundColor: Colors.textTertiary, alignSelf: 'center', marginTop: Spacing.sm, marginBottom: Spacing.sm },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: Spacing.md, paddingBottom: Spacing.md, borderBottomWidth: 1, borderBottomColor: Colors.border },
  modalTitle: { fontSize: 20, fontWeight: '700', color: Colors.textPrimary },
  pinForm: { padding: Spacing.md },
  label: { color: Colors.textSecondary, fontSize: 13, fontWeight: '500', marginTop: Spacing.md },
  pinInput: { backgroundColor: Colors.surfaceGlass, borderRadius: Radius.md, borderWidth: 1, borderColor: Colors.border, paddingHorizontal: Spacing.md, height: 56, color: Colors.textPrimary, fontSize: 28, textAlign: 'center', letterSpacing: 12, marginTop: Spacing.sm },
  primaryBtn: { backgroundColor: Colors.primary, borderRadius: Radius.md, height: 56, alignItems: 'center', justifyContent: 'center', marginTop: Spacing.lg },
  primaryBtnText: { color: Colors.background, fontSize: 18, fontWeight: '700' },
});
