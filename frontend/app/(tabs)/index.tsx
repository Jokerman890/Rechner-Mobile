import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, FlatList, TextInput, TouchableOpacity, Modal,
  Alert, ScrollView, ActivityIndicator, StyleSheet, Platform,
  KeyboardAvoidingView, RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { api } from '@/src/api';
import { Colors, Spacing, Radius, Fonts, GlassStyle, formatCurrency } from '@/src/theme';
import { Product, CartItem, Sale } from '@/src/types';

export default function VerkaufScreen() {
  const [products, setProducts] = useState<Product[]>([]);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [showCheckout, setShowCheckout] = useState(false);
  const [showCart, setShowCart] = useState(false);
  const [lastSale, setLastSale] = useState<Sale | null>(null);
  const [customerName, setCustomerName] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('Alle');

  useEffect(() => { loadProducts(); }, []);

  const loadProducts = async () => {
    try {
      const data = await api.getProducts();
      setProducts(data || []);
    } catch {
      Alert.alert('Fehler', 'Produkte konnten nicht geladen werden');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const categories = ['Alle', ...Array.from(new Set(products.map(p => p.category).filter(Boolean)))];

  const filteredProducts = products.filter(p => {
    const matchSearch = p.name.toLowerCase().includes(search.toLowerCase());
    const matchCat = selectedCategory === 'Alle' || p.category === selectedCategory;
    return matchSearch && matchCat;
  });

  const addToCart = (product: Product) => {
    setCart(prev => {
      const existing = prev.find(i => i.product.product_id === product.product_id);
      if (existing) {
        return prev.map(i =>
          i.product.product_id === product.product_id
            ? { ...i, quantity: i.quantity + 1 }
            : i
        );
      }
      return [...prev, { product, quantity: 1 }];
    });
  };

  const updateQty = (productId: string, delta: number) => {
    setCart(prev =>
      prev.map(item => {
        if (item.product.product_id === productId) {
          const newQty = item.quantity + delta;
          return newQty > 0 ? { ...item, quantity: newQty } : item;
        }
        return item;
      }).filter(item => item.quantity > 0)
    );
  };

  const removeFromCart = (productId: string) => {
    setCart(prev => prev.filter(i => i.product.product_id !== productId));
  };

  const cartTotal = cart.reduce((sum, item) => sum + item.product.price * item.quantity, 0);
  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  const checkout = async (method: string) => {
    if (method === 'unpaid' && !customerName.trim()) {
      Alert.alert('Fehler', 'Bitte Kundennamen eingeben');
      return;
    }
    try {
      const sale = await api.createSale({
        items: cart.map(item => ({
          product_id: item.product.product_id,
          quantity: item.quantity,
        })),
        payment_method: method,
        customer_name: method === 'unpaid' ? customerName : undefined,
      });
      setLastSale(sale);
      setCart([]);
      setShowCheckout(false);
      setShowCart(false);
      setCustomerName('');
      loadProducts();
      Alert.alert('Verkauf abgeschlossen', `Summe: ${formatCurrency(sale.total)}\nZahlung: ${method === 'cash' ? 'Bargeld' : method === 'card' ? 'Karte' : 'Unbezahlt'}`);
    } catch (e: any) {
      Alert.alert('Fehler', e.message || 'Verkauf fehlgeschlagen');
    }
  };

  const voidLastSale = async () => {
    if (!lastSale) return;
    Alert.alert('Stornieren?', `Verkauf über ${formatCurrency(lastSale.total)} stornieren?`, [
      { text: 'Abbrechen', style: 'cancel' },
      {
        text: 'Stornieren', style: 'destructive', onPress: async () => {
          try {
            await api.voidSale(lastSale.sale_id);
            setLastSale(null);
            loadProducts();
            Alert.alert('Storniert', 'Der Verkauf wurde storniert.');
          } catch (e: any) {
            Alert.alert('Fehler', e.message);
          }
        }
      },
    ]);
  };

  const renderProduct = ({ item }: { item: Product }) => {
    const inCart = cart.find(c => c.product.product_id === item.product_id);
    const lowStock = item.min_stock && item.stock <= item.min_stock;
    return (
      <TouchableOpacity
        testID={`product-card-${item.product_id}`}
        style={[styles.productCard, inCart && styles.productCardActive]}
        onPress={() => addToCart(item)}
        activeOpacity={0.7}
      >
        {inCart && (
          <View style={styles.cartBadge}>
            <Text style={styles.cartBadgeText}>{inCart.quantity}</Text>
          </View>
        )}
        {lowStock && (
          <View style={styles.lowStockBadge}>
            <Ionicons name="warning" size={12} color={Colors.warning} />
          </View>
        )}
        <Text style={styles.productName} numberOfLines={2}>{item.name}</Text>
        <Text style={styles.productPrice}>{formatCurrency(item.price)}</Text>
        <Text style={styles.productStock}>Bestand: {item.stock}</Text>
      </TouchableOpacity>
    );
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <ActivityIndicator size="large" color={Colors.primary} style={{ flex: 1 }} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Header */}
      <View style={styles.headerRow}>
        <Text style={styles.screenTitle}>Verkauf</Text>
        {lastSale && lastSale.status === 'completed' && (
          <TouchableOpacity testID="void-last-sale-btn" onPress={voidLastSale} style={styles.headerBtn}>
            <Ionicons name="close-circle-outline" size={20} color={Colors.error} />
            <Text style={styles.headerBtnText}>Storno</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Search */}
      <View style={styles.searchRow}>
        <View style={styles.searchBox}>
          <Ionicons name="search" size={20} color={Colors.textTertiary} />
          <TextInput
            testID="product-search-input"
            style={styles.searchInput}
            placeholder="Produkt suchen..."
            placeholderTextColor={Colors.textTertiary}
            value={search}
            onChangeText={setSearch}
          />
          {search.length > 0 && (
            <TouchableOpacity onPress={() => setSearch('')}>
              <Ionicons name="close-circle" size={20} color={Colors.textTertiary} />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Category Pills */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.catScroll} contentContainerStyle={styles.catContainer}>
        {categories.map(cat => (
          <TouchableOpacity
            key={cat}
            testID={`category-${cat}`}
            style={[styles.catPill, selectedCategory === cat && styles.catPillActive]}
            onPress={() => setSelectedCategory(cat)}
          >
            <Text style={[styles.catPillText, selectedCategory === cat && styles.catPillTextActive]}>{cat}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* Product Grid */}
      {filteredProducts.length === 0 ? (
        <View style={styles.emptyState}>
          <Ionicons name="cube-outline" size={48} color={Colors.textTertiary} />
          <Text style={styles.emptyText}>Keine Produkte gefunden</Text>
          <Text style={styles.emptySubtext}>Laden Sie Demo-Daten in den Einstellungen</Text>
        </View>
      ) : (
        <FlatList
          data={filteredProducts}
          renderItem={renderProduct}
          keyExtractor={item => item.product_id}
          numColumns={3}
          columnWrapperStyle={styles.gridRow}
          contentContainerStyle={styles.gridContent}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadProducts(); }} tintColor={Colors.primary} />}
        />
      )}

      {/* Cart Bar */}
      {cartCount > 0 && (
        <View style={styles.cartBar}>
          <TouchableOpacity testID="show-cart-btn" style={styles.cartBarLeft} onPress={() => setShowCart(true)}>
            <View style={styles.cartCountBubble}>
              <Text style={styles.cartCountText}>{cartCount}</Text>
            </View>
            <Text style={styles.cartBarLabel}>Warenkorb</Text>
          </TouchableOpacity>
          <Text style={styles.cartBarTotal}>{formatCurrency(cartTotal)}</Text>
          <TouchableOpacity testID="checkout-btn" style={styles.checkoutBtn} onPress={() => setShowCheckout(true)}>
            <Text style={styles.checkoutBtnText}>Kassieren</Text>
            <Ionicons name="arrow-forward" size={18} color={Colors.background} />
          </TouchableOpacity>
        </View>
      )}

      {/* Cart Modal */}
      <Modal visible={showCart} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHandle} />
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Warenkorb</Text>
              <TouchableOpacity testID="close-cart-btn" onPress={() => setShowCart(false)}>
                <Ionicons name="close" size={24} color={Colors.textSecondary} />
              </TouchableOpacity>
            </View>
            <ScrollView style={styles.cartList}>
              {cart.map(item => (
                <View key={item.product.product_id} style={styles.cartItem}>
                  <View style={styles.cartItemInfo}>
                    <Text style={styles.cartItemName}>{item.product.name}</Text>
                    <Text style={styles.cartItemPrice}>{formatCurrency(item.product.price)}</Text>
                  </View>
                  <View style={styles.cartItemActions}>
                    <TouchableOpacity testID={`cart-minus-${item.product.product_id}`} style={styles.qtyBtn} onPress={() => updateQty(item.product.product_id, -1)}>
                      <Ionicons name="remove" size={18} color={Colors.textPrimary} />
                    </TouchableOpacity>
                    <Text style={styles.qtyText}>{item.quantity}</Text>
                    <TouchableOpacity testID={`cart-plus-${item.product.product_id}`} style={styles.qtyBtn} onPress={() => updateQty(item.product.product_id, 1)}>
                      <Ionicons name="add" size={18} color={Colors.textPrimary} />
                    </TouchableOpacity>
                    <TouchableOpacity testID={`cart-remove-${item.product.product_id}`} onPress={() => removeFromCart(item.product.product_id)} style={styles.removeBtn}>
                      <Ionicons name="trash-outline" size={18} color={Colors.error} />
                    </TouchableOpacity>
                  </View>
                </View>
              ))}
            </ScrollView>
            <View style={styles.cartFooter}>
              <View style={styles.cartTotalRow}>
                <Text style={styles.cartTotalLabel}>Gesamt</Text>
                <Text style={styles.cartTotalValue}>{formatCurrency(cartTotal)}</Text>
              </View>
              <TouchableOpacity testID="cart-checkout-btn" style={styles.primaryBtn} onPress={() => { setShowCart(false); setShowCheckout(true); }}>
                <Text style={styles.primaryBtnText}>Kassieren</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Checkout Modal */}
      <Modal visible={showCheckout} animationType="slide" transparent>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.modalOverlay}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHandle} />
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Zahlung</Text>
              <TouchableOpacity testID="close-checkout-btn" onPress={() => setShowCheckout(false)}>
                <Ionicons name="close" size={24} color={Colors.textSecondary} />
              </TouchableOpacity>
            </View>
            <Text style={styles.checkoutTotal}>{formatCurrency(cartTotal)}</Text>
            <Text style={styles.checkoutSubtitle}>{cartCount} Artikel</Text>

            <TouchableOpacity testID="pay-cash-btn" style={styles.paymentBtn} onPress={() => checkout('cash')}>
              <Ionicons name="cash-outline" size={24} color={Colors.success} />
              <Text style={styles.paymentBtnText}>Bargeld</Text>
            </TouchableOpacity>
            <TouchableOpacity testID="pay-card-btn" style={styles.paymentBtn} onPress={() => checkout('card')}>
              <Ionicons name="card-outline" size={24} color={Colors.primary} />
              <Text style={styles.paymentBtnText}>Karte</Text>
            </TouchableOpacity>

            <View style={styles.unpaidSection}>
              <TextInput
                testID="customer-name-input"
                style={styles.input}
                placeholder="Kundenname (für Schulden)"
                placeholderTextColor={Colors.textTertiary}
                value={customerName}
                onChangeText={setCustomerName}
              />
              <TouchableOpacity testID="pay-unpaid-btn" style={[styles.paymentBtn, styles.paymentBtnUnpaid]} onPress={() => checkout('unpaid')}>
                <Ionicons name="document-text-outline" size={24} color={Colors.warning} />
                <Text style={styles.paymentBtnText}>Unbezahlt / Schuld</Text>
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
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: Spacing.md, paddingVertical: Spacing.sm },
  screenTitle: { fontSize: 28, fontWeight: '700', color: Colors.textPrimary },
  headerBtn: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  headerBtnText: { color: Colors.error, fontSize: 13, fontWeight: '600' },
  searchRow: { paddingHorizontal: Spacing.md, marginBottom: Spacing.sm },
  searchBox: { flexDirection: 'row', alignItems: 'center', backgroundColor: Colors.surface, borderRadius: Radius.md, borderWidth: 1, borderColor: Colors.border, paddingHorizontal: Spacing.md, height: 48 },
  searchInput: { flex: 1, color: Colors.textPrimary, fontSize: 16, marginLeft: Spacing.sm },
  catScroll: { maxHeight: 44, marginBottom: Spacing.sm },
  catContainer: { paddingHorizontal: Spacing.md, gap: Spacing.sm },
  catPill: { paddingHorizontal: Spacing.md, paddingVertical: Spacing.sm, borderRadius: Radius.full, backgroundColor: Colors.surface, borderWidth: 1, borderColor: Colors.border },
  catPillActive: { backgroundColor: Colors.primaryDim, borderColor: Colors.primary },
  catPillText: { color: Colors.textSecondary, fontSize: 13, fontWeight: '500' },
  catPillTextActive: { color: Colors.primary },
  emptyState: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: Spacing.sm },
  emptyText: { color: Colors.textSecondary, fontSize: 16 },
  emptySubtext: { color: Colors.textTertiary, fontSize: 13 },
  gridRow: { justifyContent: 'flex-start', gap: Spacing.sm, paddingHorizontal: Spacing.md },
  gridContent: { paddingBottom: 120, gap: Spacing.sm },
  productCard: { flex: 1, maxWidth: '31%', backgroundColor: Colors.surfaceGlass, borderRadius: Radius.md, borderWidth: 1, borderColor: Colors.border, padding: Spacing.md, minHeight: 110, justifyContent: 'space-between' },
  productCardActive: { borderColor: Colors.primary, backgroundColor: Colors.primaryDim },
  productName: { color: Colors.textPrimary, fontSize: 14, fontWeight: '600', marginBottom: Spacing.xs },
  productPrice: { color: Colors.primary, fontSize: 16, fontWeight: '700', fontFamily: Fonts.mono },
  productStock: { color: Colors.textTertiary, fontSize: 11, marginTop: Spacing.xs },
  cartBadge: { position: 'absolute', top: -6, right: -6, backgroundColor: Colors.primary, borderRadius: 12, width: 24, height: 24, alignItems: 'center', justifyContent: 'center', zIndex: 1 },
  cartBadgeText: { color: Colors.background, fontSize: 12, fontWeight: '700' },
  lowStockBadge: { position: 'absolute', top: 6, left: 6 },
  cartBar: { position: 'absolute', bottom: 0, left: 0, right: 0, flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(10, 10, 10, 0.95)', borderTopWidth: 1, borderTopColor: Colors.border, paddingHorizontal: Spacing.md, paddingVertical: Spacing.md },
  cartBarLeft: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  cartCountBubble: { backgroundColor: Colors.primary, borderRadius: 12, width: 28, height: 28, alignItems: 'center', justifyContent: 'center' },
  cartCountText: { color: Colors.background, fontSize: 14, fontWeight: '700' },
  cartBarLabel: { color: Colors.textSecondary, fontSize: 14 },
  cartBarTotal: { flex: 1, textAlign: 'right', color: Colors.textPrimary, fontSize: 18, fontWeight: '700', fontFamily: Fonts.mono, marginRight: Spacing.md },
  checkoutBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: Colors.primary, paddingHorizontal: Spacing.lg, paddingVertical: Spacing.md, borderRadius: Radius.md },
  checkoutBtnText: { color: Colors.background, fontSize: 16, fontWeight: '700' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.7)', justifyContent: 'flex-end' },
  modalSheet: { backgroundColor: Colors.surface, borderTopLeftRadius: Radius.lg, borderTopRightRadius: Radius.lg, maxHeight: '80%', paddingBottom: Spacing.xxl },
  modalHandle: { width: 40, height: 4, borderRadius: 2, backgroundColor: Colors.textTertiary, alignSelf: 'center', marginTop: Spacing.sm, marginBottom: Spacing.sm },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: Spacing.md, paddingBottom: Spacing.md, borderBottomWidth: 1, borderBottomColor: Colors.border },
  modalTitle: { fontSize: 20, fontWeight: '700', color: Colors.textPrimary },
  cartList: { paddingHorizontal: Spacing.md },
  cartItem: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: Spacing.md, borderBottomWidth: 1, borderBottomColor: Colors.borderLight },
  cartItemInfo: { flex: 1 },
  cartItemName: { color: Colors.textPrimary, fontSize: 16, fontWeight: '500' },
  cartItemPrice: { color: Colors.textSecondary, fontSize: 14, fontFamily: Fonts.mono, marginTop: 2 },
  cartItemActions: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  qtyBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: Colors.surfaceGlass, borderWidth: 1, borderColor: Colors.border, alignItems: 'center', justifyContent: 'center' },
  qtyText: { color: Colors.textPrimary, fontSize: 18, fontWeight: '700', fontFamily: Fonts.mono, minWidth: 24, textAlign: 'center' },
  removeBtn: { marginLeft: Spacing.sm },
  cartFooter: { paddingHorizontal: Spacing.md, paddingTop: Spacing.md, borderTopWidth: 1, borderTopColor: Colors.border },
  cartTotalRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: Spacing.md },
  cartTotalLabel: { color: Colors.textSecondary, fontSize: 18 },
  cartTotalValue: { color: Colors.textPrimary, fontSize: 24, fontWeight: '700', fontFamily: Fonts.mono },
  primaryBtn: { backgroundColor: Colors.primary, borderRadius: Radius.md, height: 56, alignItems: 'center', justifyContent: 'center' },
  primaryBtnText: { color: Colors.background, fontSize: 18, fontWeight: '700' },
  checkoutTotal: { fontSize: 36, fontWeight: '700', color: Colors.textPrimary, textAlign: 'center', marginTop: Spacing.lg, fontFamily: Fonts.mono },
  checkoutSubtitle: { color: Colors.textSecondary, textAlign: 'center', marginBottom: Spacing.lg },
  paymentBtn: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, marginHorizontal: Spacing.md, marginBottom: Spacing.md, backgroundColor: Colors.surfaceGlass, borderRadius: Radius.md, borderWidth: 1, borderColor: Colors.border, padding: Spacing.lg, height: 60 },
  paymentBtnUnpaid: { borderColor: Colors.warningDim },
  paymentBtnText: { color: Colors.textPrimary, fontSize: 16, fontWeight: '600' },
  unpaidSection: { marginTop: Spacing.sm },
  input: { marginHorizontal: Spacing.md, marginBottom: Spacing.md, backgroundColor: Colors.surfaceGlass, borderRadius: Radius.md, borderWidth: 1, borderColor: Colors.border, paddingHorizontal: Spacing.md, height: 50, color: Colors.textPrimary, fontSize: 16 },
});
