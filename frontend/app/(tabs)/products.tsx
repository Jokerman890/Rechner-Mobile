import React, { useState, useEffect } from 'react';
import {
  View, Text, FlatList, TextInput, TouchableOpacity, Pressable, Modal,
  Alert, ScrollView, ActivityIndicator, StyleSheet, Platform,
  KeyboardAvoidingView, RefreshControl,
} from 'react-native';
import Animated, { FadeIn, FadeInDown, FadeInUp, useSharedValue, useAnimatedStyle, withSpring } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { api } from '@/src/api';
import { Colors, Spacing, Radius, Fonts, Timing, formatCurrency } from '@/src/theme';
import { PrimaryButton, EmptyState, StatusBadge, SectionHeader } from '@/src/components';
import { Product } from '@/src/types';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);
const EMPTY_FORM = { name: '', price: '', barcode: '', sku: '', category: '', stock: '0', min_stock: '', note: '' };

function ProductRow({ item, index, onEdit, onStock, onArchive }: { item: Product; index: number; onEdit: () => void; onStock: () => void; onArchive: () => void }) {
  const scale = useSharedValue(1);
  const animStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  const lowStock = item.min_stock != null && item.stock <= item.min_stock;
  const stockPct = item.min_stock ? Math.min(1, item.stock / (item.min_stock * 3)) : 1;

  return (
    <Animated.View entering={FadeInDown.delay(index * 40).springify()}>
      <AnimatedPressable
        testID={`product-item-${item.product_id}`}
        style={[animStyle, s.prodRow, !item.active && s.prodInactive]}
        onPressIn={() => { scale.value = withSpring(0.98, Timing.spring); }}
        onPressOut={() => { scale.value = withSpring(1, Timing.spring); }}
        onPress={onEdit}
      >
        {/* Left: Product info */}
        <View style={s.prodInfo}>
          <View style={s.prodNameRow}>
            <Text style={s.prodName} numberOfLines={1}>{item.name}</Text>
            {item.category && (
              <View style={s.catBadge}><Text style={s.catBadgeText}>{item.category}</Text></View>
            )}
          </View>
          <View style={s.prodMeta}>
            <Text style={s.prodPrice}>{formatCurrency(item.price)}</Text>
            <View style={s.stockIndicator}>
              <View style={s.stockBarBg}>
                <View style={[s.stockBarFill, { width: `${stockPct * 100}%`, backgroundColor: lowStock ? Colors.warning : Colors.success }]} />
              </View>
              <Text style={[s.stockCount, lowStock && { color: Colors.warning }]}>{item.stock}</Text>
              {lowStock && <Ionicons name="alert-circle" size={13} color={Colors.warning} style={{ marginLeft: 2 }} />}
            </View>
          </View>
          {!item.active && <Text style={s.archivedLabel}>Archiviert</Text>}
        </View>

        {/* Right: Actions */}
        <View style={s.prodActions}>
          <TouchableOpacity testID={`stock-btn-${item.product_id}`} style={s.actionCircle} onPress={onStock}>
            <Ionicons name="layers-outline" size={18} color={Colors.primary} />
          </TouchableOpacity>
          <TouchableOpacity testID={`archive-btn-${item.product_id}`} style={s.actionCircle} onPress={onArchive}>
            <Ionicons name="archive-outline" size={18} color={Colors.textTertiary} />
          </TouchableOpacity>
        </View>
      </AnimatedPressable>
    </Animated.View>
  );
}

export default function ProdukteScreen() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [showStock, setShowStock] = useState(false);
  const [stockProduct, setStockProduct] = useState<Product | null>(null);
  const [stockQty, setStockQty] = useState('');
  const [stockType, setStockType] = useState<'incoming' | 'correction'>('incoming');

  useEffect(() => { load(); }, []);
  const load = async () => {
    try { setProducts((await api.getProducts(false)) || []); } catch {} finally { setLoading(false); setRefreshing(false); }
  };

  const openAdd = () => { setEditingProduct(null); setForm(EMPTY_FORM); setShowForm(true); };
  const openEdit = (p: Product) => {
    setEditingProduct(p);
    setForm({ name: p.name, price: p.price.toString(), barcode: p.barcode || '', sku: p.sku || '', category: p.category || '', stock: p.stock.toString(), min_stock: p.min_stock?.toString() || '', note: p.note || '' });
    setShowForm(true);
  };

  const save = async () => {
    if (!form.name.trim() || !form.price) { Alert.alert('Fehler', 'Name und Preis sind Pflichtfelder'); return; }
    const data = { name: form.name.trim(), price: parseFloat(form.price.replace(',', '.')), barcode: form.barcode || null, sku: form.sku || null, category: form.category || null, stock: parseInt(form.stock) || 0, min_stock: form.min_stock ? parseInt(form.min_stock) : null, note: form.note || null };
    try {
      if (editingProduct) await api.updateProduct(editingProduct.product_id, data);
      else await api.createProduct(data);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setShowForm(false); load();
    } catch (e: any) { Alert.alert('Fehler', e.message); }
  };

  const archive = (p: Product) => {
    Alert.alert('Archivieren?', `"${p.name}" deaktivieren?`, [
      { text: 'Abbrechen', style: 'cancel' },
      { text: 'Archivieren', style: 'destructive', onPress: async () => { try { await api.archiveProduct(p.product_id); load(); } catch (e: any) { Alert.alert('Fehler', e.message); } } },
    ]);
  };

  const openStockAdj = (p: Product) => { setStockProduct(p); setStockQty(''); setStockType('incoming'); setShowStock(true); };
  const applyStock = async () => {
    if (!stockProduct || !stockQty) return;
    try {
      await api.adjustStock(stockProduct.product_id, { quantity: parseInt(stockQty), type: stockType, note: stockType === 'incoming' ? 'Wareneingang' : 'Bestandskorrektur' });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setShowStock(false); load();
    } catch (e: any) { Alert.alert('Fehler', e.message); }
  };

  const filtered = products.filter(p => p.name.toLowerCase().includes(search.toLowerCase()));
  const activeCount = products.filter(p => p.active).length;

  if (loading) return <SafeAreaView style={s.container}><ActivityIndicator size="large" color={Colors.primary} style={{ flex: 1 }} /></SafeAreaView>;

  return (
    <SafeAreaView style={s.container} edges={['top']}>
      <Animated.View entering={FadeIn} style={s.header}>
        <View>
          <Text style={s.title}>Produkte</Text>
          <Text style={s.subtitle}>{activeCount} aktiv</Text>
        </View>
      </Animated.View>

      <Animated.View entering={FadeInDown.delay(80)} style={s.searchWrap}>
        <Ionicons name="search" size={18} color={Colors.textTertiary} />
        <TextInput testID="product-search" style={s.searchInput} placeholder="Suchen..." placeholderTextColor={Colors.textTertiary} value={search} onChangeText={setSearch} />
        {search.length > 0 && <TouchableOpacity onPress={() => setSearch('')}><Ionicons name="close-circle" size={18} color={Colors.textTertiary} /></TouchableOpacity>}
      </Animated.View>

      {filtered.length === 0 ? (
        <EmptyState icon={<Ionicons name="cube-outline" size={52} color={Colors.textTertiary} />} title="Keine Produkte" subtitle="Tippen Sie + um ein Produkt hinzuzufügen" />
      ) : (
        <FlatList data={filtered} renderItem={({ item, index }) => <ProductRow item={item} index={index} onEdit={() => openEdit(item)} onStock={() => openStockAdj(item)} onArchive={() => archive(item)} />}
          keyExtractor={i => i.product_id} contentContainerStyle={s.list}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={Colors.primary} />}
        />
      )}

      {/* FAB */}
      <Animated.View entering={FadeInUp.delay(300).springify()}>
        <TouchableOpacity testID="add-product-fab" style={s.fab} onPress={openAdd}>
          <LinearGradient colors={[Colors.primary, Colors.secondary]} style={s.fabGrad}>
            <Ionicons name="add" size={28} color="#FFF" />
          </LinearGradient>
        </TouchableOpacity>
      </Animated.View>

      {/* Product Form Modal */}
      <Modal visible={showForm} animationType="slide" transparent>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={s.overlay}>
          <View style={s.sheet}>
            <View style={s.handle} />
            <View style={s.sheetHeader}>
              <Text style={s.sheetTitle}>{editingProduct ? 'Produkt bearbeiten' : 'Neues Produkt'}</Text>
              <TouchableOpacity testID="close-form-btn" onPress={() => setShowForm(false)}><Ionicons name="close" size={24} color={Colors.textSecondary} /></TouchableOpacity>
            </View>
            <ScrollView style={s.formScroll} contentContainerStyle={{ paddingBottom: 20 }} keyboardShouldPersistTaps="handled">
              <Text style={s.label}>Name *</Text>
              <TextInput testID="product-name-input" style={s.input} value={form.name} onChangeText={v => setForm({...form, name: v})} placeholderTextColor={Colors.textTertiary} placeholder="z.B. Kaffee" />
              <Text style={s.label}>Preis *</Text>
              <TextInput testID="product-price-input" style={s.input} value={form.price} onChangeText={v => setForm({...form, price: v})} keyboardType="decimal-pad" placeholderTextColor={Colors.textTertiary} placeholder="0,00" />
              <View style={s.row}>
                <View style={s.halfField}><Text style={s.label}>Kategorie</Text><TextInput style={s.input} value={form.category} onChangeText={v => setForm({...form, category: v})} placeholderTextColor={Colors.textTertiary} placeholder="Getränke" /></View>
                <View style={s.halfField}><Text style={s.label}>Bestand</Text><TextInput style={s.input} value={form.stock} onChangeText={v => setForm({...form, stock: v})} keyboardType="number-pad" placeholderTextColor={Colors.textTertiary} /></View>
              </View>
              <View style={s.row}>
                <View style={s.halfField}><Text style={s.label}>Mindestbestand</Text><TextInput style={s.input} value={form.min_stock} onChangeText={v => setForm({...form, min_stock: v})} keyboardType="number-pad" placeholderTextColor={Colors.textTertiary} /></View>
                <View style={s.halfField}><Text style={s.label}>Barcode</Text><TextInput style={s.input} value={form.barcode} onChangeText={v => setForm({...form, barcode: v})} placeholderTextColor={Colors.textTertiary} /></View>
              </View>
              <Text style={s.label}>SKU</Text>
              <TextInput style={s.input} value={form.sku} onChangeText={v => setForm({...form, sku: v})} placeholderTextColor={Colors.textTertiary} />
              <Text style={s.label}>Notiz</Text>
              <TextInput style={[s.input, { height: 80, textAlignVertical: 'top', paddingTop: 14 }]} value={form.note} onChangeText={v => setForm({...form, note: v})} placeholderTextColor={Colors.textTertiary} multiline />
            </ScrollView>
            <View style={s.formFooter}>
              <PrimaryButton testID="save-product-btn" title={editingProduct ? 'Speichern' : 'Erstellen'} onPress={save} />
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Stock Adjustment Modal */}
      <Modal visible={showStock} animationType="slide" transparent>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={s.overlay}>
          <View style={s.sheetSmall}>
            <View style={s.handle} />
            <View style={s.sheetHeader}>
              <Text style={s.sheetTitle} numberOfLines={1}>Bestand: {stockProduct?.name}</Text>
              <TouchableOpacity testID="close-stock-btn" onPress={() => setShowStock(false)}><Ionicons name="close" size={24} color={Colors.textSecondary} /></TouchableOpacity>
            </View>
            <View style={s.stockCurrent}>
              <Text style={s.stockCurrentLabel}>Aktueller Bestand</Text>
              <Text style={s.stockCurrentValue}>{stockProduct?.stock}</Text>
            </View>
            <View style={s.typeRow}>
              <TouchableOpacity testID="stock-incoming-btn" style={[s.typeBtn, stockType === 'incoming' && s.typeBtnActive]} onPress={() => setStockType('incoming')}>
                <Ionicons name="arrow-down-circle-outline" size={18} color={stockType === 'incoming' ? Colors.primary : Colors.textTertiary} />
                <Text style={[s.typeBtnText, stockType === 'incoming' && s.typeBtnTextActive]}>Eingang</Text>
              </TouchableOpacity>
              <TouchableOpacity testID="stock-correction-btn" style={[s.typeBtn, stockType === 'correction' && s.typeBtnActive]} onPress={() => setStockType('correction')}>
                <Ionicons name="swap-horizontal-outline" size={18} color={stockType === 'correction' ? Colors.primary : Colors.textTertiary} />
                <Text style={[s.typeBtnText, stockType === 'correction' && s.typeBtnTextActive]}>Korrektur</Text>
              </TouchableOpacity>
            </View>
            <TextInput testID="stock-qty-input" style={s.input} value={stockQty} onChangeText={setStockQty} keyboardType="number-pad" placeholder={stockType === 'incoming' ? 'Menge hinzufügen' : 'Neuer Bestand'} placeholderTextColor={Colors.textTertiary} />
            <PrimaryButton testID="apply-stock-btn" title="Anwenden" onPress={applyStock} />
            <View style={{ height: 20 }} />
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  header: { paddingHorizontal: 20, paddingTop: Spacing.sm, paddingBottom: Spacing.sm },
  title: { fontSize: 28, fontWeight: '800', color: Colors.textPrimary, letterSpacing: -0.5 },
  subtitle: { fontSize: 13, color: Colors.textTertiary, marginTop: 2 },
  searchWrap: { flexDirection: 'row', alignItems: 'center', marginHorizontal: 20, marginBottom: 12, backgroundColor: Colors.surfaceGlass, borderRadius: Radius.md, borderWidth: 1, borderColor: Colors.border, paddingHorizontal: 14, height: 48 },
  searchInput: { flex: 1, color: Colors.textPrimary, fontSize: 15, marginLeft: 10 },
  list: { paddingHorizontal: 20, paddingBottom: 120 },
  prodRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: Colors.surfaceGlass, borderRadius: Radius.lg, borderWidth: 1, borderColor: Colors.border, padding: 16, marginBottom: 10 },
  prodInactive: { opacity: 0.4 },
  prodInfo: { flex: 1 },
  prodNameRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6 },
  prodName: { color: Colors.textPrimary, fontSize: 16, fontWeight: '700', flex: 1 },
  catBadge: { backgroundColor: Colors.white05, borderRadius: Radius.xs, paddingHorizontal: 8, paddingVertical: 2 },
  catBadgeText: { color: Colors.textTertiary, fontSize: 11, fontWeight: '500' },
  prodMeta: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  prodPrice: { color: Colors.primary, fontSize: 17, fontWeight: '800', fontFamily: Fonts.mono },
  stockIndicator: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  stockBarBg: { width: 40, height: 4, borderRadius: 2, backgroundColor: Colors.white05 },
  stockBarFill: { height: 4, borderRadius: 2 },
  stockCount: { color: Colors.textTertiary, fontSize: 13, fontFamily: Fonts.mono, fontWeight: '600' },
  archivedLabel: { color: Colors.error, fontSize: 11, fontWeight: '600', marginTop: 4 },
  prodActions: { flexDirection: 'row', gap: 8, marginLeft: 12 },
  actionCircle: { width: 40, height: 40, borderRadius: 20, backgroundColor: Colors.white05, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: Colors.border },
  fab: { position: 'absolute', bottom: 24, right: 24 },
  fabGrad: { width: 60, height: 60, borderRadius: 30, alignItems: 'center', justifyContent: 'center' },
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: Colors.surface, borderTopLeftRadius: Radius.xl, borderTopRightRadius: Radius.xl, maxHeight: '88%', paddingBottom: 40 },
  sheetSmall: { backgroundColor: Colors.surface, borderTopLeftRadius: Radius.xl, borderTopRightRadius: Radius.xl, paddingBottom: 40, paddingHorizontal: 20 },
  handle: { width: 36, height: 4, borderRadius: 2, backgroundColor: Colors.textTertiary, alignSelf: 'center', marginTop: 10, marginBottom: 8 },
  sheetHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingBottom: 14, borderBottomWidth: 1, borderBottomColor: Colors.border },
  sheetTitle: { fontSize: 20, fontWeight: '800', color: Colors.textPrimary, flex: 1 },
  formScroll: { paddingHorizontal: 20 },
  label: { color: Colors.textSecondary, fontSize: 13, fontWeight: '600', marginTop: 16, marginBottom: 6 },
  input: { backgroundColor: 'rgba(15, 20, 30, 0.8)', borderRadius: Radius.md, borderWidth: 1, borderColor: Colors.border, paddingHorizontal: 16, height: 52, color: Colors.textPrimary, fontSize: 16 },
  row: { flexDirection: 'row', gap: 12 },
  halfField: { flex: 1 },
  formFooter: { paddingHorizontal: 20, paddingTop: 12 },
  stockCurrent: { alignItems: 'center', paddingVertical: 20 },
  stockCurrentLabel: { color: Colors.textTertiary, fontSize: 13, fontWeight: '500' },
  stockCurrentValue: { color: Colors.textPrimary, fontSize: 36, fontWeight: '800', fontFamily: Fonts.mono },
  typeRow: { flexDirection: 'row', gap: 10, marginBottom: 16 },
  typeBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 14, borderRadius: Radius.md, borderWidth: 1, borderColor: Colors.border, backgroundColor: Colors.surfaceGlass },
  typeBtnActive: { borderColor: Colors.primary + '40', backgroundColor: Colors.primaryDim },
  typeBtnText: { color: Colors.textTertiary, fontWeight: '600', fontSize: 14 },
  typeBtnTextActive: { color: Colors.primary },
});
