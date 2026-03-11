import React, { useState, useEffect } from 'react';
import {
  View, Text, FlatList, TextInput, TouchableOpacity, Modal,
  Alert, ScrollView, ActivityIndicator, StyleSheet, Platform,
  KeyboardAvoidingView, RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { api } from '@/src/api';
import { Colors, Spacing, Radius, Fonts, GlassStyle, formatCurrency } from '@/src/theme';
import { Product } from '@/src/types';

const EMPTY_PRODUCT = { name: '', price: '', barcode: '', sku: '', category: '', stock: '0', min_stock: '', note: '' };

export default function ProdukteScreen() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [form, setForm] = useState(EMPTY_PRODUCT);
  const [showStockModal, setShowStockModal] = useState(false);
  const [stockProduct, setStockProduct] = useState<Product | null>(null);
  const [stockQty, setStockQty] = useState('');
  const [stockType, setStockType] = useState<'incoming' | 'correction'>('incoming');

  useEffect(() => { loadProducts(); }, []);

  const loadProducts = async () => {
    try {
      const data = await api.getProducts(false);
      setProducts(data || []);
    } catch {
      Alert.alert('Fehler', 'Produkte konnten nicht geladen werden');
    } finally { setLoading(false); setRefreshing(false); }
  };

  const openAdd = () => {
    setEditingProduct(null);
    setForm(EMPTY_PRODUCT);
    setShowForm(true);
  };

  const openEdit = (p: Product) => {
    setEditingProduct(p);
    setForm({
      name: p.name,
      price: p.price.toString(),
      barcode: p.barcode || '',
      sku: p.sku || '',
      category: p.category || '',
      stock: p.stock.toString(),
      min_stock: p.min_stock?.toString() || '',
      note: p.note || '',
    });
    setShowForm(true);
  };

  const saveProduct = async () => {
    if (!form.name.trim() || !form.price) {
      Alert.alert('Fehler', 'Name und Preis sind Pflichtfelder');
      return;
    }
    const data = {
      name: form.name.trim(),
      price: parseFloat(form.price.replace(',', '.')),
      barcode: form.barcode || null,
      sku: form.sku || null,
      category: form.category || null,
      stock: parseInt(form.stock) || 0,
      min_stock: form.min_stock ? parseInt(form.min_stock) : null,
      note: form.note || null,
    };
    try {
      if (editingProduct) {
        await api.updateProduct(editingProduct.product_id, data);
      } else {
        await api.createProduct(data);
      }
      setShowForm(false);
      loadProducts();
    } catch (e: any) {
      Alert.alert('Fehler', e.message);
    }
  };

  const archiveProduct = (p: Product) => {
    Alert.alert('Archivieren?', `"${p.name}" deaktivieren?`, [
      { text: 'Abbrechen', style: 'cancel' },
      { text: 'Archivieren', style: 'destructive', onPress: async () => {
        try { await api.archiveProduct(p.product_id); loadProducts(); } catch (e: any) { Alert.alert('Fehler', e.message); }
      }},
    ]);
  };

  const openStockAdjust = (p: Product) => {
    setStockProduct(p);
    setStockQty('');
    setStockType('incoming');
    setShowStockModal(true);
  };

  const adjustStock = async () => {
    if (!stockProduct || !stockQty) return;
    try {
      await api.adjustStock(stockProduct.product_id, {
        quantity: parseInt(stockQty),
        type: stockType,
        note: stockType === 'incoming' ? 'Wareneingang' : 'Bestandskorrektur',
      });
      setShowStockModal(false);
      loadProducts();
    } catch (e: any) { Alert.alert('Fehler', e.message); }
  };

  const filtered = products.filter(p => p.name.toLowerCase().includes(search.toLowerCase()));

  const renderProduct = ({ item }: { item: Product }) => {
    const lowStock = item.min_stock != null && item.stock <= item.min_stock;
    return (
      <TouchableOpacity testID={`product-item-${item.product_id}`} style={[styles.productRow, !item.active && styles.productInactive]} onPress={() => openEdit(item)} activeOpacity={0.7}>
        <View style={styles.productInfo}>
          <View style={styles.productNameRow}>
            <Text style={styles.productName} numberOfLines={1}>{item.name}</Text>
            {item.category && <View style={styles.categoryBadge}><Text style={styles.categoryText}>{item.category}</Text></View>}
          </View>
          <View style={styles.productMeta}>
            <Text style={styles.productPrice}>{formatCurrency(item.price)}</Text>
            <View style={[styles.stockBadge, lowStock && styles.stockBadgeLow]}>
              {lowStock && <Ionicons name="warning" size={12} color={Colors.warning} />}
              <Text style={[styles.stockText, lowStock && styles.stockTextLow]}>Bestand: {item.stock}</Text>
            </View>
          </View>
          {!item.active && <Text style={styles.inactiveText}>Archiviert</Text>}
        </View>
        <View style={styles.productActions}>
          <TouchableOpacity testID={`stock-btn-${item.product_id}`} style={styles.actionBtn} onPress={() => openStockAdjust(item)}>
            <Ionicons name="layers-outline" size={20} color={Colors.primary} />
          </TouchableOpacity>
          <TouchableOpacity testID={`archive-btn-${item.product_id}`} style={styles.actionBtn} onPress={() => archiveProduct(item)}>
            <Ionicons name="archive-outline" size={20} color={Colors.error} />
          </TouchableOpacity>
        </View>
      </TouchableOpacity>
    );
  };

  if (loading) return <SafeAreaView style={styles.container}><ActivityIndicator size="large" color={Colors.primary} style={{ flex: 1 }} /></SafeAreaView>;

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.screenTitle}>Produkte</Text>
        <Text style={styles.countText}>{products.filter(p => p.active).length} aktiv</Text>
      </View>
      <View style={styles.searchRow}>
        <View style={styles.searchBox}>
          <Ionicons name="search" size={20} color={Colors.textTertiary} />
          <TextInput testID="product-search" style={styles.searchInput} placeholder="Suchen..." placeholderTextColor={Colors.textTertiary} value={search} onChangeText={setSearch} />
        </View>
      </View>

      {filtered.length === 0 ? (
        <View style={styles.emptyState}>
          <Ionicons name="cube-outline" size={48} color={Colors.textTertiary} />
          <Text style={styles.emptyText}>Keine Produkte</Text>
        </View>
      ) : (
        <FlatList
          data={filtered}
          renderItem={renderProduct}
          keyExtractor={item => item.product_id}
          contentContainerStyle={styles.listContent}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadProducts(); }} tintColor={Colors.primary} />}
        />
      )}

      <TouchableOpacity testID="add-product-fab" style={styles.fab} onPress={openAdd}>
        <Ionicons name="add" size={28} color={Colors.background} />
      </TouchableOpacity>

      {/* Product Form Modal */}
      <Modal visible={showForm} animationType="slide" transparent>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.modalOverlay}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHandle} />
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{editingProduct ? 'Produkt bearbeiten' : 'Neues Produkt'}</Text>
              <TouchableOpacity testID="close-form-btn" onPress={() => setShowForm(false)}>
                <Ionicons name="close" size={24} color={Colors.textSecondary} />
              </TouchableOpacity>
            </View>
            <ScrollView style={styles.formScroll} contentContainerStyle={styles.formContent}>
              <Text style={styles.label}>Name *</Text>
              <TextInput testID="product-name-input" style={styles.input} value={form.name} onChangeText={v => setForm({...form, name: v})} placeholderTextColor={Colors.textTertiary} placeholder="z.B. Kaffee" />
              <Text style={styles.label}>Preis (€) *</Text>
              <TextInput testID="product-price-input" style={styles.input} value={form.price} onChangeText={v => setForm({...form, price: v})} keyboardType="decimal-pad" placeholderTextColor={Colors.textTertiary} placeholder="0,00" />
              <Text style={styles.label}>Kategorie</Text>
              <TextInput style={styles.input} value={form.category} onChangeText={v => setForm({...form, category: v})} placeholderTextColor={Colors.textTertiary} placeholder="z.B. Getränke" />
              <Text style={styles.label}>Bestand</Text>
              <TextInput style={styles.input} value={form.stock} onChangeText={v => setForm({...form, stock: v})} keyboardType="number-pad" placeholderTextColor={Colors.textTertiary} />
              <Text style={styles.label}>Mindestbestand</Text>
              <TextInput style={styles.input} value={form.min_stock} onChangeText={v => setForm({...form, min_stock: v})} keyboardType="number-pad" placeholderTextColor={Colors.textTertiary} />
              <Text style={styles.label}>Barcode</Text>
              <TextInput style={styles.input} value={form.barcode} onChangeText={v => setForm({...form, barcode: v})} placeholderTextColor={Colors.textTertiary} />
              <Text style={styles.label}>SKU</Text>
              <TextInput style={styles.input} value={form.sku} onChangeText={v => setForm({...form, sku: v})} placeholderTextColor={Colors.textTertiary} />
              <Text style={styles.label}>Notiz</Text>
              <TextInput style={[styles.input, { height: 80 }]} value={form.note} onChangeText={v => setForm({...form, note: v})} placeholderTextColor={Colors.textTertiary} multiline />
            </ScrollView>
            <View style={styles.formFooter}>
              <TouchableOpacity testID="save-product-btn" style={styles.primaryBtn} onPress={saveProduct}>
                <Text style={styles.primaryBtnText}>{editingProduct ? 'Speichern' : 'Erstellen'}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Stock Adjustment Modal */}
      <Modal visible={showStockModal} animationType="slide" transparent>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.modalOverlay}>
          <View style={styles.modalSheetSmall}>
            <View style={styles.modalHandle} />
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Bestand: {stockProduct?.name}</Text>
              <TouchableOpacity testID="close-stock-btn" onPress={() => setShowStockModal(false)}>
                <Ionicons name="close" size={24} color={Colors.textSecondary} />
              </TouchableOpacity>
            </View>
            <Text style={styles.currentStock}>Aktuell: {stockProduct?.stock}</Text>
            <View style={styles.typeRow}>
              <TouchableOpacity testID="stock-incoming-btn" style={[styles.typeBtn, stockType === 'incoming' && styles.typeBtnActive]} onPress={() => setStockType('incoming')}>
                <Text style={[styles.typeBtnText, stockType === 'incoming' && styles.typeBtnTextActive]}>Wareneingang</Text>
              </TouchableOpacity>
              <TouchableOpacity testID="stock-correction-btn" style={[styles.typeBtn, stockType === 'correction' && styles.typeBtnActive]} onPress={() => setStockType('correction')}>
                <Text style={[styles.typeBtnText, stockType === 'correction' && styles.typeBtnTextActive]}>Korrektur</Text>
              </TouchableOpacity>
            </View>
            <TextInput testID="stock-qty-input" style={styles.input} value={stockQty} onChangeText={setStockQty} keyboardType="number-pad" placeholder={stockType === 'incoming' ? 'Menge hinzufügen' : 'Neuer Bestand'} placeholderTextColor={Colors.textTertiary} />
            <TouchableOpacity testID="apply-stock-btn" style={styles.primaryBtn} onPress={adjustStock}>
              <Text style={styles.primaryBtnText}>Anwenden</Text>
            </TouchableOpacity>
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
  countText: { color: Colors.textSecondary, fontSize: 14 },
  searchRow: { paddingHorizontal: Spacing.md, marginBottom: Spacing.md },
  searchBox: { flexDirection: 'row', alignItems: 'center', backgroundColor: Colors.surface, borderRadius: Radius.md, borderWidth: 1, borderColor: Colors.border, paddingHorizontal: Spacing.md, height: 48 },
  searchInput: { flex: 1, color: Colors.textPrimary, fontSize: 16, marginLeft: Spacing.sm },
  listContent: { paddingHorizontal: Spacing.md, paddingBottom: 100 },
  productRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: Colors.surfaceGlass, borderRadius: Radius.md, borderWidth: 1, borderColor: Colors.border, padding: Spacing.md, marginBottom: Spacing.sm },
  productInactive: { opacity: 0.5 },
  productInfo: { flex: 1 },
  productNameRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, marginBottom: Spacing.xs },
  productName: { color: Colors.textPrimary, fontSize: 16, fontWeight: '600', flex: 1 },
  categoryBadge: { backgroundColor: Colors.surfaceLight, borderRadius: Radius.sm, paddingHorizontal: Spacing.sm, paddingVertical: 2 },
  categoryText: { color: Colors.textSecondary, fontSize: 11 },
  productMeta: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  productPrice: { color: Colors.primary, fontSize: 16, fontWeight: '700', fontFamily: Fonts.mono },
  stockBadge: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  stockBadgeLow: {},
  stockText: { color: Colors.textTertiary, fontSize: 12 },
  stockTextLow: { color: Colors.warning },
  inactiveText: { color: Colors.error, fontSize: 11, marginTop: 2 },
  productActions: { flexDirection: 'row', gap: Spacing.sm },
  actionBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: Colors.surfaceLight, alignItems: 'center', justifyContent: 'center' },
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
  formContent: { paddingVertical: Spacing.md, gap: Spacing.xs },
  label: { color: Colors.textSecondary, fontSize: 13, fontWeight: '500', marginTop: Spacing.sm },
  input: { backgroundColor: Colors.surfaceGlass, borderRadius: Radius.md, borderWidth: 1, borderColor: Colors.border, paddingHorizontal: Spacing.md, height: 50, color: Colors.textPrimary, fontSize: 16, marginTop: Spacing.xs },
  formFooter: { paddingHorizontal: Spacing.md, paddingTop: Spacing.md },
  primaryBtn: { backgroundColor: Colors.primary, borderRadius: Radius.md, height: 56, alignItems: 'center', justifyContent: 'center', marginTop: Spacing.md },
  primaryBtnText: { color: Colors.background, fontSize: 18, fontWeight: '700' },
  currentStock: { color: Colors.textSecondary, fontSize: 16, textAlign: 'center', marginVertical: Spacing.md },
  typeRow: { flexDirection: 'row', gap: Spacing.sm, marginBottom: Spacing.md },
  typeBtn: { flex: 1, paddingVertical: Spacing.md, borderRadius: Radius.md, borderWidth: 1, borderColor: Colors.border, alignItems: 'center' },
  typeBtnActive: { borderColor: Colors.primary, backgroundColor: Colors.primaryDim },
  typeBtnText: { color: Colors.textSecondary, fontWeight: '600' },
  typeBtnTextActive: { color: Colors.primary },
});
