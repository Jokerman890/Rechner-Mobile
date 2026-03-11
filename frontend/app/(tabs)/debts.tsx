import React, { useState, useEffect } from 'react';
import {
  View, Text, FlatList, TextInput, TouchableOpacity, Modal,
  Alert, ScrollView, ActivityIndicator, StyleSheet, Platform,
  KeyboardAvoidingView, RefreshControl, Linking,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { api } from '@/src/api';
import { Colors, Spacing, Radius, Fonts, formatCurrency, formatDate } from '@/src/theme';
import { Debt } from '@/src/types';

const STATUS_LABELS: Record<string, string> = {
  open: 'Offen',
  partially_paid: 'Teilbezahlt',
  paid: 'Bezahlt',
  overdue: 'Überfällig',
  due_today: 'Heute fällig',
  due_soon: 'Bald fällig',
};
const STATUS_COLORS: Record<string, string> = {
  open: Colors.primary,
  partially_paid: Colors.warning,
  paid: Colors.success,
  overdue: Colors.error,
  due_today: Colors.error,
  due_soon: Colors.warning,
};

export default function SchuldenScreen() {
  const [debts, setDebts] = useState<Debt[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState('all');
  const [showForm, setShowForm] = useState(false);
  const [showPayment, setShowPayment] = useState(false);
  const [selectedDebt, setSelectedDebt] = useState<Debt | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [form, setForm] = useState({ customer_name: '', amount: '', phone: '', note: '', due_date: '' });
  const [payAmount, setPayAmount] = useState('');
  const [payNote, setPayNote] = useState('');

  useEffect(() => { loadDebts(); }, [filter]);

  const loadDebts = async () => {
    try {
      const data = await api.getDebts(filter === 'all' ? undefined : filter);
      setDebts(data || []);
    } catch {
      Alert.alert('Fehler', 'Schulden konnten nicht geladen werden');
    } finally { setLoading(false); setRefreshing(false); }
  };

  const openAdd = () => {
    setForm({ customer_name: '', amount: '', phone: '', note: '', due_date: '' });
    setShowForm(true);
  };

  const saveDebt = async () => {
    if (!form.customer_name.trim() || !form.amount) {
      Alert.alert('Fehler', 'Name und Betrag sind Pflichtfelder');
      return;
    }
    try {
      await api.createDebt({
        customer_name: form.customer_name.trim(),
        amount: parseFloat(form.amount.replace(',', '.')),
        phone: form.phone || null,
        note: form.note || null,
        due_date: form.due_date || null,
      });
      setShowForm(false);
      loadDebts();
    } catch (e: any) { Alert.alert('Fehler', e.message); }
  };

  const openPayment = (debt: Debt) => {
    setSelectedDebt(debt);
    setPayAmount('');
    setPayNote('');
    setShowPayment(true);
  };

  const addPayment = async () => {
    if (!selectedDebt || !payAmount) return;
    try {
      await api.addPayment(selectedDebt.debt_id, {
        amount: parseFloat(payAmount.replace(',', '.')),
        note: payNote || null,
      });
      setShowPayment(false);
      loadDebts();
    } catch (e: any) { Alert.alert('Fehler', e.message); }
  };

  const callContact = (phone: string) => {
    Linking.openURL(`tel:${phone}`);
  };

  const filters = [
    { key: 'all', label: 'Alle' },
    { key: 'open', label: 'Offen' },
    { key: 'paid', label: 'Bezahlt' },
  ];

  const renderDebt = ({ item }: { item: Debt }) => {
    const displayStatus = item.display_status || item.status;
    const color = STATUS_COLORS[displayStatus] || Colors.textSecondary;
    const isExpanded = expandedId === item.debt_id;
    return (
      <TouchableOpacity testID={`debt-card-${item.debt_id}`} style={styles.debtCard} onPress={() => setExpandedId(isExpanded ? null : item.debt_id)} activeOpacity={0.7}>
        <View style={styles.debtHeader}>
          <View style={styles.debtCustomer}>
            <Ionicons name="person-circle-outline" size={24} color={color} />
            <View style={{ flex: 1 }}>
              <Text style={styles.customerName}>{item.customer_name}</Text>
              {item.phone && <Text style={styles.customerPhone}>{item.phone}</Text>}
            </View>
          </View>
          <View style={styles.debtAmounts}>
            <Text style={[styles.remainingAmount, { color }]}>{formatCurrency(item.remaining_amount)}</Text>
            {item.remaining_amount !== item.original_amount && (
              <Text style={styles.originalAmount}>von {formatCurrency(item.original_amount)}</Text>
            )}
          </View>
        </View>
        <View style={styles.debtMeta}>
          <View style={[styles.statusBadge, { backgroundColor: color + '20' }]}>
            <Text style={[styles.statusText, { color }]}>{STATUS_LABELS[displayStatus] || displayStatus}</Text>
          </View>
          {item.due_date && <Text style={styles.dueDate}>Fällig: {formatDate(item.due_date)}</Text>}
        </View>
        {isExpanded && (
          <View style={styles.debtExpanded}>
            {item.note && <Text style={styles.debtNote}>{item.note}</Text>}
            {item.payments.length > 0 && (
              <View style={styles.paymentHistory}>
                <Text style={styles.paymentHistoryTitle}>Zahlungen</Text>
                {item.payments.map((p, idx) => (
                  <View key={idx} style={styles.paymentRow}>
                    <Text style={styles.paymentAmount}>{formatCurrency(p.amount)}</Text>
                    <Text style={styles.paymentDate}>{formatDate(p.date)}</Text>
                    {p.note && <Text style={styles.paymentNote}>{p.note}</Text>}
                  </View>
                ))}
              </View>
            )}
            <View style={styles.debtActions}>
              {item.status !== 'paid' && (
                <TouchableOpacity testID={`pay-debt-${item.debt_id}`} style={styles.debtActionBtn} onPress={() => openPayment(item)}>
                  <Ionicons name="cash-outline" size={18} color={Colors.success} />
                  <Text style={[styles.debtActionText, { color: Colors.success }]}>Zahlung</Text>
                </TouchableOpacity>
              )}
              {item.phone && (
                <TouchableOpacity testID={`call-debt-${item.debt_id}`} style={styles.debtActionBtn} onPress={() => callContact(item.phone!)}>
                  <Ionicons name="call-outline" size={18} color={Colors.primary} />
                  <Text style={[styles.debtActionText, { color: Colors.primary }]}>Anrufen</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>
        )}
      </TouchableOpacity>
    );
  };

  if (loading) return <SafeAreaView style={styles.container}><ActivityIndicator size="large" color={Colors.primary} style={{ flex: 1 }} /></SafeAreaView>;

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.screenTitle}>Schulden</Text>
        <Text style={styles.totalDebt}>
          {formatCurrency(debts.filter(d => d.status !== 'paid').reduce((s, d) => s + d.remaining_amount, 0))}
        </Text>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filterScroll} contentContainerStyle={styles.filterContainer}>
        {filters.map(f => (
          <TouchableOpacity key={f.key} testID={`debt-filter-${f.key}`} style={[styles.filterPill, filter === f.key && styles.filterPillActive]} onPress={() => setFilter(f.key)}>
            <Text style={[styles.filterText, filter === f.key && styles.filterTextActive]}>{f.label}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {debts.length === 0 ? (
        <View style={styles.emptyState}>
          <Ionicons name="document-text-outline" size={48} color={Colors.textTertiary} />
          <Text style={styles.emptyText}>Keine Schulden</Text>
        </View>
      ) : (
        <FlatList
          data={debts}
          renderItem={renderDebt}
          keyExtractor={item => item.debt_id}
          contentContainerStyle={styles.listContent}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadDebts(); }} tintColor={Colors.primary} />}
        />
      )}

      <TouchableOpacity testID="add-debt-fab" style={styles.fab} onPress={openAdd}>
        <Ionicons name="add" size={28} color={Colors.background} />
      </TouchableOpacity>

      {/* New Debt Modal */}
      <Modal visible={showForm} animationType="slide" transparent>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.modalOverlay}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHandle} />
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Neue Schuld</Text>
              <TouchableOpacity testID="close-debt-form" onPress={() => setShowForm(false)}>
                <Ionicons name="close" size={24} color={Colors.textSecondary} />
              </TouchableOpacity>
            </View>
            <ScrollView style={styles.formScroll}>
              <Text style={styles.label}>Kundenname *</Text>
              <TextInput testID="debt-name-input" style={styles.input} value={form.customer_name} onChangeText={v => setForm({...form, customer_name: v})} placeholderTextColor={Colors.textTertiary} placeholder="Name" />
              <Text style={styles.label}>Betrag (€) *</Text>
              <TextInput testID="debt-amount-input" style={styles.input} value={form.amount} onChangeText={v => setForm({...form, amount: v})} keyboardType="decimal-pad" placeholderTextColor={Colors.textTertiary} placeholder="0,00" />
              <Text style={styles.label}>Telefon</Text>
              <TextInput style={styles.input} value={form.phone} onChangeText={v => setForm({...form, phone: v})} keyboardType="phone-pad" placeholderTextColor={Colors.textTertiary} placeholder="+49..." />
              <Text style={styles.label}>Fälligkeitsdatum (JJJJ-MM-TT)</Text>
              <TextInput style={styles.input} value={form.due_date} onChangeText={v => setForm({...form, due_date: v})} placeholderTextColor={Colors.textTertiary} placeholder="2026-03-20" />
              <Text style={styles.label}>Notiz</Text>
              <TextInput style={[styles.input, { height: 80 }]} value={form.note} onChangeText={v => setForm({...form, note: v})} placeholderTextColor={Colors.textTertiary} multiline />
            </ScrollView>
            <View style={styles.formFooter}>
              <TouchableOpacity testID="save-debt-btn" style={styles.primaryBtn} onPress={saveDebt}>
                <Text style={styles.primaryBtnText}>Erstellen</Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Payment Modal */}
      <Modal visible={showPayment} animationType="slide" transparent>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.modalOverlay}>
          <View style={styles.modalSheetSmall}>
            <View style={styles.modalHandle} />
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Zahlung: {selectedDebt?.customer_name}</Text>
              <TouchableOpacity testID="close-payment-modal" onPress={() => setShowPayment(false)}>
                <Ionicons name="close" size={24} color={Colors.textSecondary} />
              </TouchableOpacity>
            </View>
            <Text style={styles.remainingLabel}>Restbetrag: {selectedDebt ? formatCurrency(selectedDebt.remaining_amount) : ''}</Text>
            <Text style={styles.label}>Zahlungsbetrag (€)</Text>
            <TextInput testID="payment-amount-input" style={styles.input} value={payAmount} onChangeText={setPayAmount} keyboardType="decimal-pad" placeholderTextColor={Colors.textTertiary} placeholder="0,00" />
            <Text style={styles.label}>Notiz</Text>
            <TextInput style={styles.input} value={payNote} onChangeText={setPayNote} placeholderTextColor={Colors.textTertiary} placeholder="Optional" />
            <View style={styles.payActions}>
              {selectedDebt && (
                <TouchableOpacity testID="pay-full-btn" style={styles.payFullBtn} onPress={() => setPayAmount(selectedDebt.remaining_amount.toString())}>
                  <Text style={styles.payFullText}>Komplett bezahlen</Text>
                </TouchableOpacity>
              )}
              <TouchableOpacity testID="submit-payment-btn" style={styles.primaryBtn} onPress={addPayment}>
                <Text style={styles.primaryBtnText}>Zahlung buchen</Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', paddingHorizontal: Spacing.md, paddingVertical: Spacing.sm },
  screenTitle: { fontSize: 28, fontWeight: '700', color: Colors.textPrimary },
  totalDebt: { color: Colors.error, fontSize: 18, fontWeight: '700', fontFamily: Fonts.mono },
  filterScroll: { maxHeight: 44, marginBottom: Spacing.sm },
  filterContainer: { paddingHorizontal: Spacing.md, gap: Spacing.sm },
  filterPill: { paddingHorizontal: Spacing.md, paddingVertical: Spacing.sm, borderRadius: Radius.full, backgroundColor: Colors.surface, borderWidth: 1, borderColor: Colors.border },
  filterPillActive: { backgroundColor: Colors.primaryDim, borderColor: Colors.primary },
  filterText: { color: Colors.textSecondary, fontSize: 14, fontWeight: '500' },
  filterTextActive: { color: Colors.primary },
  listContent: { paddingHorizontal: Spacing.md, paddingBottom: 100 },
  debtCard: { backgroundColor: Colors.surfaceGlass, borderRadius: Radius.md, borderWidth: 1, borderColor: Colors.border, padding: Spacing.md, marginBottom: Spacing.sm },
  debtHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  debtCustomer: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, flex: 1 },
  customerName: { color: Colors.textPrimary, fontSize: 16, fontWeight: '600' },
  customerPhone: { color: Colors.textTertiary, fontSize: 12 },
  debtAmounts: { alignItems: 'flex-end' },
  remainingAmount: { fontSize: 18, fontWeight: '700', fontFamily: Fonts.mono },
  originalAmount: { color: Colors.textTertiary, fontSize: 12, fontFamily: Fonts.mono },
  debtMeta: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, marginTop: Spacing.sm },
  statusBadge: { paddingHorizontal: Spacing.sm, paddingVertical: 2, borderRadius: Radius.sm },
  statusText: { fontSize: 12, fontWeight: '600' },
  dueDate: { color: Colors.textTertiary, fontSize: 12 },
  debtExpanded: { marginTop: Spacing.md, paddingTop: Spacing.md, borderTopWidth: 1, borderTopColor: Colors.border },
  debtNote: { color: Colors.textSecondary, fontSize: 13, marginBottom: Spacing.sm },
  paymentHistory: { marginBottom: Spacing.md },
  paymentHistoryTitle: { color: Colors.textSecondary, fontSize: 13, fontWeight: '600', marginBottom: Spacing.xs },
  paymentRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, paddingVertical: Spacing.xs },
  paymentAmount: { color: Colors.success, fontFamily: Fonts.mono, fontSize: 14 },
  paymentDate: { color: Colors.textTertiary, fontSize: 12 },
  paymentNote: { color: Colors.textTertiary, fontSize: 12 },
  debtActions: { flexDirection: 'row', gap: Spacing.md },
  debtActionBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: Spacing.sm, paddingHorizontal: Spacing.md, borderRadius: Radius.sm, backgroundColor: Colors.surfaceLight },
  debtActionText: { fontSize: 14, fontWeight: '500' },
  emptyState: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: Spacing.sm },
  emptyText: { color: Colors.textSecondary, fontSize: 16 },
  fab: { position: 'absolute', bottom: 24, right: 24, width: 60, height: 60, borderRadius: 30, backgroundColor: Colors.primary, alignItems: 'center', justifyContent: 'center', shadowColor: Colors.primary, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.4, shadowRadius: 12, elevation: 8 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.7)', justifyContent: 'flex-end' },
  modalSheet: { backgroundColor: Colors.surface, borderTopLeftRadius: Radius.lg, borderTopRightRadius: Radius.lg, maxHeight: '85%', paddingBottom: Spacing.xxl },
  modalSheetSmall: { backgroundColor: Colors.surface, borderTopLeftRadius: Radius.lg, borderTopRightRadius: Radius.lg, paddingBottom: Spacing.xxl, paddingHorizontal: Spacing.md },
  modalHandle: { width: 40, height: 4, borderRadius: 2, backgroundColor: Colors.textTertiary, alignSelf: 'center', marginTop: Spacing.sm, marginBottom: Spacing.sm },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: Spacing.md, paddingBottom: Spacing.md, borderBottomWidth: 1, borderBottomColor: Colors.border },
  modalTitle: { fontSize: 20, fontWeight: '700', color: Colors.textPrimary },
  formScroll: { paddingHorizontal: Spacing.md },
  label: { color: Colors.textSecondary, fontSize: 13, fontWeight: '500', marginTop: Spacing.md },
  input: { backgroundColor: Colors.surfaceGlass, borderRadius: Radius.md, borderWidth: 1, borderColor: Colors.border, paddingHorizontal: Spacing.md, height: 50, color: Colors.textPrimary, fontSize: 16, marginTop: Spacing.xs },
  formFooter: { paddingHorizontal: Spacing.md, paddingTop: Spacing.md },
  primaryBtn: { backgroundColor: Colors.primary, borderRadius: Radius.md, height: 56, alignItems: 'center', justifyContent: 'center', marginTop: Spacing.md },
  primaryBtnText: { color: Colors.background, fontSize: 18, fontWeight: '700' },
  remainingLabel: { color: Colors.textSecondary, fontSize: 16, textAlign: 'center', marginVertical: Spacing.md, fontFamily: Fonts.mono },
  payActions: { marginTop: Spacing.md },
  payFullBtn: { alignItems: 'center', paddingVertical: Spacing.md, borderRadius: Radius.md, borderWidth: 1, borderColor: Colors.success, backgroundColor: Colors.successDim },
  payFullText: { color: Colors.success, fontWeight: '600' },
});
