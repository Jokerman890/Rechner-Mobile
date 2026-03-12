import React, { useState, useEffect } from 'react';
import {
  View, Text, FlatList, TextInput, TouchableOpacity, Pressable, Modal,
  Alert, ScrollView, ActivityIndicator, StyleSheet, Platform,
  KeyboardAvoidingView, RefreshControl, Linking,
} from 'react-native';
import Animated, { FadeIn, FadeInDown, FadeInUp, useSharedValue, useAnimatedStyle, withSpring, withTiming } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { api } from '@/src/api';
import { Colors, Spacing, Radius, Fonts, Timing, formatCurrency, formatDate } from '@/src/theme';
import { PrimaryButton, StatusBadge, EmptyState } from '@/src/components';
import { Debt } from '@/src/types';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);
const STATUS_MAP: Record<string, { label: string; color: string }> = {
  open: { label: 'Offen', color: Colors.primary },
  partially_paid: { label: 'Teilbezahlt', color: Colors.warning },
  paid: { label: 'Bezahlt', color: Colors.success },
  overdue: { label: 'Überfällig', color: Colors.error },
  due_today: { label: 'Heute fällig', color: Colors.error },
  due_soon: { label: 'Bald fällig', color: Colors.warning },
};

function DebtCard({ item, index, expanded, onToggle, onPay, onCall }: any) {
  const scale = useSharedValue(1);
  const animStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  const ds = item.display_status || item.status;
  const status = STATUS_MAP[ds] || STATUS_MAP.open;
  const initials = item.customer_name.split(' ').map((w: string) => w[0]).join('').slice(0, 2).toUpperCase();

  return (
    <Animated.View entering={FadeInDown.delay(index * 50).springify()}>
      <AnimatedPressable
        testID={`debt-card-${item.debt_id}`}
        style={[animStyle, s.debtCard]}
        onPressIn={() => { scale.value = withSpring(0.98, Timing.spring); }}
        onPressOut={() => { scale.value = withSpring(1, Timing.spring); }}
        onPress={onToggle}
      >
        <View style={s.debtTop}>
          <View style={[s.avatar, { borderColor: status.color + '40' }]}>
            <Text style={[s.avatarText, { color: status.color }]}>{initials}</Text>
          </View>
          <View style={s.debtInfo}>
            <Text style={s.debtName}>{item.customer_name}</Text>
            <View style={s.debtMetaRow}>
              <StatusBadge label={status.label} color={status.color} />
              {item.due_date && <Text style={s.dueText}>Fällig: {formatDate(item.due_date)}</Text>}
            </View>
          </View>
          <View style={s.debtAmountCol}>
            <Text style={[s.remainingAmt, { color: status.color }]}>{formatCurrency(item.remaining_amount)}</Text>
            {item.remaining_amount !== item.original_amount && (
              <Text style={s.originalAmt}>von {formatCurrency(item.original_amount)}</Text>
            )}
          </View>
        </View>

        {/* Progress bar */}
        {item.original_amount > 0 && item.status !== 'paid' && (
          <View style={s.progressBg}>
            <View style={[s.progressFill, { width: `${((item.original_amount - item.remaining_amount) / item.original_amount) * 100}%` }]} />
          </View>
        )}

        {expanded && (
          <Animated.View entering={FadeIn.duration(200)} style={s.expandedArea}>
            {item.note && <Text style={s.debtNote}>{item.note}</Text>}
            {item.phone && <Text style={s.debtPhone}>{item.phone}</Text>}

            {item.payments.length > 0 && (
              <View style={s.payHistory}>
                <Text style={s.payHistoryTitle}>Zahlungsverlauf</Text>
                {item.payments.map((p: any, idx: number) => (
                  <View key={idx} style={s.payRow}>
                    <View style={s.payDot} />
                    <Text style={s.payAmt}>{formatCurrency(p.amount)}</Text>
                    <Text style={s.payDate}>{formatDate(p.date)}</Text>
                    {p.note && <Text style={s.payNote}>{p.note}</Text>}
                  </View>
                ))}
              </View>
            )}

            <View style={s.debtActions}>
              {item.status !== 'paid' && (
                <TouchableOpacity testID={`pay-debt-${item.debt_id}`} style={[s.actBtn, { backgroundColor: Colors.successDim, borderColor: Colors.success + '30' }]} onPress={onPay}>
                  <Ionicons name="cash-outline" size={18} color={Colors.success} />
                  <Text style={[s.actBtnText, { color: Colors.success }]}>Zahlung</Text>
                </TouchableOpacity>
              )}
              {item.phone && (
                <TouchableOpacity testID={`call-debt-${item.debt_id}`} style={[s.actBtn, { backgroundColor: Colors.primaryDim, borderColor: Colors.primary + '30' }]} onPress={onCall}>
                  <Ionicons name="call-outline" size={18} color={Colors.primary} />
                  <Text style={[s.actBtnText, { color: Colors.primary }]}>Anrufen</Text>
                </TouchableOpacity>
              )}
            </View>
          </Animated.View>
        )}
      </AnimatedPressable>
    </Animated.View>
  );
}

export default function SchuldenScreen() {
  const [debts, setDebts] = useState<Debt[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState('all');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [showPayment, setShowPayment] = useState(false);
  const [selectedDebt, setSelectedDebt] = useState<Debt | null>(null);
  const [form, setForm] = useState({ customer_name: '', amount: '', phone: '', note: '', due_date: '' });
  const [payAmount, setPayAmount] = useState('');
  const [payNote, setPayNote] = useState('');

  useEffect(() => { loadDebts(); }, [filter]);
  const loadDebts = async () => {
    try { setDebts((await api.getDebts(filter === 'all' ? undefined : filter)) || []); } catch {} finally { setLoading(false); setRefreshing(false); }
  };

  const openAdd = () => { setForm({ customer_name: '', amount: '', phone: '', note: '', due_date: '' }); setShowForm(true); };
  const saveDebt = async () => {
    if (!form.customer_name.trim() || !form.amount) { Alert.alert('Fehler', 'Name und Betrag sind Pflichtfelder'); return; }
    try {
      await api.createDebt({ customer_name: form.customer_name.trim(), amount: parseFloat(form.amount.replace(',', '.')), phone: form.phone || null, note: form.note || null, due_date: form.due_date || null });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setShowForm(false); loadDebts();
    } catch (e: any) { Alert.alert('Fehler', e.message); }
  };

  const openPayment = (d: Debt) => { setSelectedDebt(d); setPayAmount(''); setPayNote(''); setShowPayment(true); };
  const addPayment = async () => {
    if (!selectedDebt || !payAmount) return;
    try {
      await api.addPayment(selectedDebt.debt_id, { amount: parseFloat(payAmount.replace(',', '.')), note: payNote || null });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setShowPayment(false); loadDebts();
    } catch (e: any) { Alert.alert('Fehler', e.message); }
  };

  const totalOpen = debts.filter(d => d.status !== 'paid').reduce((s, d) => s + d.remaining_amount, 0);
  const filters = [{ key: 'all', label: 'Alle' }, { key: 'open', label: 'Offen' }, { key: 'paid', label: 'Bezahlt' }];

  if (loading) return <SafeAreaView style={s.container}><ActivityIndicator size="large" color={Colors.primary} style={{ flex: 1 }} /></SafeAreaView>;

  return (
    <SafeAreaView style={s.container} edges={['top']}>
      <Animated.View entering={FadeIn} style={s.header}>
        <View>
          <Text style={s.title}>Schulden</Text>
          <Text style={s.sub}>{debts.length} Einträge</Text>
        </View>
        <View style={s.totalBox}>
          <Text style={s.totalLabel}>Offen</Text>
          <Text style={s.totalValue}>{formatCurrency(totalOpen)}</Text>
        </View>
      </Animated.View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.filterRow} contentContainerStyle={s.filterContainer}>
        {filters.map((f, i) => (
          <Animated.View key={f.key} entering={FadeInDown.delay(100 + i * 40)}>
            <TouchableOpacity testID={`debt-filter-${f.key}`} style={[s.filterChip, filter === f.key && s.filterActive]} onPress={() => setFilter(f.key)}>
              <Text style={[s.filterText, filter === f.key && s.filterTextActive]}>{f.label}</Text>
            </TouchableOpacity>
          </Animated.View>
        ))}
      </ScrollView>

      {debts.length === 0 ? (
        <EmptyState icon={<Ionicons name="document-text-outline" size={52} color={Colors.textTertiary} />} title="Keine Schulden" subtitle="Alles bezahlt!" />
      ) : (
        <FlatList data={debts} renderItem={({ item, index }) => (
          <DebtCard item={item} index={index} expanded={expandedId === item.debt_id} onToggle={() => setExpandedId(expandedId === item.debt_id ? null : item.debt_id)}
            onPay={() => openPayment(item)} onCall={() => item.phone && Linking.openURL(`tel:${item.phone}`)} />
        )} keyExtractor={i => i.debt_id} contentContainerStyle={s.list}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadDebts(); }} tintColor={Colors.primary} />}
        />
      )}

      <Animated.View entering={FadeInUp.delay(300).springify()}>
        <TouchableOpacity testID="add-debt-fab" style={s.fab} onPress={openAdd}>
          <LinearGradient colors={[Colors.primary, Colors.secondary]} style={s.fabGrad}>
            <Ionicons name="add" size={28} color="#FFF" />
          </LinearGradient>
        </TouchableOpacity>
      </Animated.View>

      {/* New Debt Modal */}
      <Modal visible={showForm} animationType="slide" transparent>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={s.overlay}>
          <View style={s.sheet}>
            <View style={s.handle} />
            <View style={s.sheetHeader}>
              <Text style={s.sheetTitle}>Neue Schuld</Text>
              <TouchableOpacity testID="close-debt-form" onPress={() => setShowForm(false)}><Ionicons name="close" size={24} color={Colors.textSecondary} /></TouchableOpacity>
            </View>
            <ScrollView style={{ paddingHorizontal: 20 }} keyboardShouldPersistTaps="handled">
              <Text style={s.label}>Kundenname *</Text>
              <TextInput testID="debt-name-input" style={s.input} value={form.customer_name} onChangeText={v => setForm({...form, customer_name: v})} placeholderTextColor={Colors.textTertiary} placeholder="Name" />
              <Text style={s.label}>Betrag *</Text>
              <TextInput testID="debt-amount-input" style={s.input} value={form.amount} onChangeText={v => setForm({...form, amount: v})} keyboardType="decimal-pad" placeholderTextColor={Colors.textTertiary} placeholder="0,00" />
              <Text style={s.label}>Telefon</Text>
              <TextInput style={s.input} value={form.phone} onChangeText={v => setForm({...form, phone: v})} keyboardType="phone-pad" placeholderTextColor={Colors.textTertiary} placeholder="+49..." />
              <Text style={s.label}>Fällig am (JJJJ-MM-TT)</Text>
              <TextInput style={s.input} value={form.due_date} onChangeText={v => setForm({...form, due_date: v})} placeholderTextColor={Colors.textTertiary} placeholder="2026-04-01" />
              <Text style={s.label}>Notiz</Text>
              <TextInput style={[s.input, { height: 80, textAlignVertical: 'top', paddingTop: 14 }]} value={form.note} onChangeText={v => setForm({...form, note: v})} placeholderTextColor={Colors.textTertiary} multiline />
            </ScrollView>
            <View style={{ paddingHorizontal: 20, paddingTop: 12, paddingBottom: 40 }}>
              <PrimaryButton testID="save-debt-btn" title="Erstellen" onPress={saveDebt} />
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Payment Modal */}
      <Modal visible={showPayment} animationType="slide" transparent>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={s.overlay}>
          <View style={s.sheetSmall}>
            <View style={s.handle} />
            <View style={s.sheetHeader}>
              <Text style={s.sheetTitle} numberOfLines={1}>Zahlung</Text>
              <TouchableOpacity testID="close-payment-modal" onPress={() => setShowPayment(false)}><Ionicons name="close" size={24} color={Colors.textSecondary} /></TouchableOpacity>
            </View>
            <View style={s.payModalInfo}>
              <Text style={s.payModalName}>{selectedDebt?.customer_name}</Text>
              <Text style={s.payModalRemaining}>Restbetrag: {selectedDebt ? formatCurrency(selectedDebt.remaining_amount) : ''}</Text>
            </View>
            <Text style={s.label}>Zahlungsbetrag</Text>
            <TextInput testID="payment-amount-input" style={s.input} value={payAmount} onChangeText={setPayAmount} keyboardType="decimal-pad" placeholderTextColor={Colors.textTertiary} placeholder="0,00" />
            {selectedDebt && (
              <TouchableOpacity testID="pay-full-btn" style={s.payFullBtn} onPress={() => setPayAmount(selectedDebt.remaining_amount.toString())}>
                <Ionicons name="checkmark-done" size={18} color={Colors.success} />
                <Text style={s.payFullText}>Komplett bezahlen ({formatCurrency(selectedDebt.remaining_amount)})</Text>
              </TouchableOpacity>
            )}
            <Text style={s.label}>Notiz</Text>
            <TextInput style={s.input} value={payNote} onChangeText={setPayNote} placeholderTextColor={Colors.textTertiary} placeholder="Optional" />
            <PrimaryButton testID="submit-payment-btn" title="Zahlung buchen" variant="success" onPress={addPayment} />
            <View style={{ height: 20 }} />
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', paddingHorizontal: 20, paddingTop: Spacing.sm, paddingBottom: Spacing.sm },
  title: { fontSize: 28, fontWeight: '800', color: Colors.textPrimary, letterSpacing: -0.5 },
  sub: { fontSize: 13, color: Colors.textTertiary, marginTop: 2 },
  totalBox: { alignItems: 'flex-end' },
  totalLabel: { color: Colors.textTertiary, fontSize: 12, fontWeight: '600' },
  totalValue: { color: Colors.error, fontSize: 20, fontWeight: '800', fontFamily: Fonts.mono },
  filterRow: { maxHeight: 40, marginBottom: 12 },
  filterContainer: { paddingHorizontal: 20, gap: 8 },
  filterChip: { paddingHorizontal: 18, paddingVertical: 8, borderRadius: Radius.full, backgroundColor: Colors.surfaceGlass, borderWidth: 1, borderColor: Colors.border },
  filterActive: { backgroundColor: Colors.primaryDim, borderColor: Colors.primary + '40' },
  filterText: { color: Colors.textSecondary, fontSize: 13, fontWeight: '600' },
  filterTextActive: { color: Colors.primary },
  list: { paddingHorizontal: 20, paddingBottom: 120 },
  debtCard: { backgroundColor: Colors.surfaceGlass, borderRadius: Radius.lg, borderWidth: 1, borderColor: Colors.border, padding: 16, marginBottom: 12, overflow: 'hidden' },
  debtTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: { width: 44, height: 44, borderRadius: 22, borderWidth: 2, alignItems: 'center', justifyContent: 'center', backgroundColor: Colors.white05 },
  avatarText: { fontSize: 15, fontWeight: '800' },
  debtInfo: { flex: 1 },
  debtName: { color: Colors.textPrimary, fontSize: 16, fontWeight: '700' },
  debtMetaRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4 },
  dueText: { color: Colors.textTertiary, fontSize: 12 },
  debtAmountCol: { alignItems: 'flex-end' },
  remainingAmt: { fontSize: 18, fontWeight: '800', fontFamily: Fonts.mono },
  originalAmt: { color: Colors.textTertiary, fontSize: 12, fontFamily: Fonts.mono },
  progressBg: { height: 3, borderRadius: 2, backgroundColor: Colors.white05, marginTop: 12 },
  progressFill: { height: 3, borderRadius: 2, backgroundColor: Colors.success },
  expandedArea: { marginTop: 14, paddingTop: 14, borderTopWidth: 1, borderTopColor: Colors.border },
  debtNote: { color: Colors.textSecondary, fontSize: 13, marginBottom: 8, lineHeight: 18 },
  debtPhone: { color: Colors.textTertiary, fontSize: 13, marginBottom: 8, fontFamily: Fonts.mono },
  payHistory: { marginBottom: 12 },
  payHistoryTitle: { color: Colors.textTertiary, fontSize: 12, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 8 },
  payRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 4 },
  payDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: Colors.success },
  payAmt: { color: Colors.success, fontFamily: Fonts.mono, fontSize: 14, fontWeight: '600' },
  payDate: { color: Colors.textTertiary, fontSize: 12 },
  payNote: { color: Colors.textTertiary, fontSize: 12, fontStyle: 'italic' },
  debtActions: { flexDirection: 'row', gap: 10 },
  actBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 10, paddingHorizontal: 16, borderRadius: Radius.md, borderWidth: 1 },
  actBtnText: { fontSize: 14, fontWeight: '600' },
  fab: { position: 'absolute', bottom: 24, right: 24 },
  fabGrad: { width: 60, height: 60, borderRadius: 30, alignItems: 'center', justifyContent: 'center' },
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: Colors.surface, borderTopLeftRadius: Radius.xl, borderTopRightRadius: Radius.xl, maxHeight: '85%', paddingBottom: 10 },
  sheetSmall: { backgroundColor: Colors.surface, borderTopLeftRadius: Radius.xl, borderTopRightRadius: Radius.xl, paddingHorizontal: 20, paddingBottom: 40 },
  handle: { width: 36, height: 4, borderRadius: 2, backgroundColor: Colors.textTertiary, alignSelf: 'center', marginTop: 10, marginBottom: 8 },
  sheetHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingBottom: 14, borderBottomWidth: 1, borderBottomColor: Colors.border },
  sheetTitle: { fontSize: 20, fontWeight: '800', color: Colors.textPrimary, flex: 1 },
  label: { color: Colors.textSecondary, fontSize: 13, fontWeight: '600', marginTop: 16, marginBottom: 6 },
  input: { backgroundColor: 'rgba(15, 20, 30, 0.8)', borderRadius: Radius.md, borderWidth: 1, borderColor: Colors.border, paddingHorizontal: 16, height: 52, color: Colors.textPrimary, fontSize: 16 },
  payModalInfo: { alignItems: 'center', paddingVertical: 20, gap: 4 },
  payModalName: { color: Colors.textPrimary, fontSize: 18, fontWeight: '700' },
  payModalRemaining: { color: Colors.textSecondary, fontSize: 15, fontFamily: Fonts.mono },
  payFullBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: 12, paddingVertical: 12, borderRadius: Radius.md, borderWidth: 1, borderColor: Colors.success + '30', backgroundColor: Colors.successDim },
  payFullText: { color: Colors.success, fontWeight: '600', fontSize: 14 },
});
