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
import { PressableGlass, PrimaryButton, EmptyState, AccentLine } from '@/src/components';
import { Product, CartItem, Sale } from '@/src/types';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

function ProductCard({ item, inCart, onPress, index }: { item: Product; inCart?: CartItem; onPress: () => void; index: number }) {
  const scale = useSharedValue(1);
  const animStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  const lowStock = item.min_stock != null && item.stock <= item.min_stock;

  return (
    <Animated.View entering={FadeInDown.delay(index * 30).springify()}>
      <AnimatedPressable
        testID={`product-card-${item.product_id}`}
        style={[animStyle, s.productCard, inCart && s.productCardActive]}
        onPressIn={() => { scale.value = withSpring(0.94, Timing.spring); }}
        onPressOut={() => { scale.value = withSpring(1, Timing.spring); }}
        onPress={onPress}
      >
        {inCart && (
          <View style={s.cartBadge}>
            <Text style={s.cartBadgeText}>{inCart.quantity}</Text>
          </View>
        )}
        {lowStock && (
          <View style={s.lowBadge}>
            <Ionicons name="alert-circle" size={14} color={Colors.warning} />
          </View>
        )}
        <Text style={s.prodName} numberOfLines={2}>{item.name}</Text>
        <Text style={s.prodPrice}>{formatCurrency(item.price)}</Text>
        <View style={s.stockRow}>
          <View style={[s.stockDot, { backgroundColor: lowStock ? Colors.warning : Colors.success }]} />
          <Text style={s.stockText}>{item.stock}</Text>
        </View>
      </AnimatedPressable>
    </Animated.View>
  );
}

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
  const [selectedCat, setSelectedCat] = useState('Alle');

  useEffect(() => { loadProducts(); }, []);

  const loadProducts = async () => {
    try { setProducts((await api.getProducts()) || []); } catch {} finally { setLoading(false); setRefreshing(false); }
  };

  const categories = ['Alle', ...Array.from(new Set(products.map(p => p.category).filter(Boolean)))];
  const filtered = products.filter(p => {
    const ms = p.name.toLowerCase().includes(search.toLowerCase());
    const mc = selectedCat === 'Alle' || p.category === selectedCat;
    return ms && mc;
  });

  const addToCart = (product: Product) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setCart(prev => {
      const ex = prev.find(i => i.product.product_id === product.product_id);
      if (ex) return prev.map(i => i.product.product_id === product.product_id ? { ...i, quantity: i.quantity + 1 } : i);
      return [...prev, { product, quantity: 1 }];
    });
  };
  const updateQty = (pid: string, d: number) => {
    setCart(prev => prev.map(i => i.product.product_id === pid ? { ...i, quantity: Math.max(0, i.quantity + d) } : i).filter(i => i.quantity > 0));
  };
  const removeFromCart = (pid: string) => setCart(prev => prev.filter(i => i.product.product_id !== pid));
  const cartTotal = cart.reduce((s, i) => s + i.product.price * i.quantity, 0);
  const cartCount = cart.reduce((s, i) => s + i.quantity, 0);

  const checkout = async (method: string) => {
    if (method === 'unpaid' && !customerName.trim()) { Alert.alert('Fehler', 'Bitte Kundennamen eingeben'); return; }
    try {
      const sale = await api.createSale({
        items: cart.map(i => ({ product_id: i.product.product_id, quantity: i.quantity })),
        payment_method: method,
        customer_name: method === 'unpaid' ? customerName : undefined,
      });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setLastSale(sale); setCart([]); setShowCheckout(false); setShowCart(false); setCustomerName('');
      loadProducts();
      Alert.alert('Verkauf abgeschlossen', `${formatCurrency(sale.total)} — ${method === 'cash' ? 'Bargeld' : method === 'card' ? 'Karte' : 'Unbezahlt'}`);
    } catch (e: any) { Alert.alert('Fehler', e.message); }
  };

  const voidLastSale = () => {
    if (!lastSale) return;
    Alert.alert('Stornieren?', `${formatCurrency(lastSale.total)} stornieren?`, [
      { text: 'Abbrechen', style: 'cancel' },
      { text: 'Stornieren', style: 'destructive', onPress: async () => {
        try { await api.voidSale(lastSale.sale_id); setLastSale(null); loadProducts(); } catch (e: any) { Alert.alert('Fehler', e.message); }
      }},
    ]);
  };

  if (loading) return <SafeAreaView style={s.container}><ActivityIndicator size="large" color={Colors.primary} style={{ flex: 1 }} /></SafeAreaView>;

  return (
    <SafeAreaView style={s.container} edges={['top']}>
      {/* Header */}
      <Animated.View entering={FadeIn} style={s.header}>
        <View>
          <Text style={s.screenTitle}>Verkauf</Text>
          <Text style={s.screenSub}>{products.length} Produkte</Text>
        </View>
        {lastSale && lastSale.status === 'completed' && (
          <TouchableOpacity testID="void-last-sale-btn" onPress={voidLastSale} style={s.voidBtn}>
            <Ionicons name="close-circle" size={18} color={Colors.error} />
            <Text style={s.voidText}>Storno</Text>
          </TouchableOpacity>
        )}
      </Animated.View>

      {/* Search */}
      <Animated.View entering={FadeInDown.delay(100)} style={s.searchWrap}>
        <Ionicons name="search" size={18} color={Colors.textTertiary} />
        <TextInput testID="product-search-input" style={s.searchInput} placeholder="Produkt suchen..." placeholderTextColor={Colors.textTertiary} value={search} onChangeText={setSearch} />
        {search.length > 0 && <TouchableOpacity onPress={() => setSearch('')}><Ionicons name="close-circle" size={18} color={Colors.textTertiary} /></TouchableOpacity>}
      </Animated.View>

      {/* Category Chips */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.catScroll} contentContainerStyle={s.catRow}>
        {categories.map((c, i) => (
          <Animated.View key={c} entering={FadeInDown.delay(150 + i * 40)}>
            <TouchableOpacity testID={`category-${c}`} style={[s.catChip, selectedCat === c && s.catChipActive]} onPress={() => setSelectedCat(c)}>
              <Text style={[s.catText, selectedCat === c && s.catTextActive]}>{c}</Text>
            </TouchableOpacity>
          </Animated.View>
        ))}
      </ScrollView>

      {/* Products Grid */}
      {filtered.length === 0 ? (
        <EmptyState icon={<Ionicons name="cube-outline" size={52} color={Colors.textTertiary} />} title="Keine Produkte gefunden" subtitle="Laden Sie Demo-Daten in den Einstellungen" />
      ) : (
        <FlatList
          data={filtered}
          renderItem={({ item, index }) => <ProductCard item={item} inCart={cart.find(c => c.product.product_id === item.product_id)} onPress={() => addToCart(item)} index={index} />}
          keyExtractor={i => i.product_id}
          numColumns={3}
          columnWrapperStyle={s.gridRow}
          contentContainerStyle={s.gridContent}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadProducts(); }} tintColor={Colors.primary} />}
        />
      )}

      {/* Cart Bar */}
      {cartCount > 0 && (
        <Animated.View entering={FadeInUp.springify()}>
          <BlurView intensity={50} tint="dark" style={s.cartBar}>
            <View style={s.cartBarOverlay} />
            <TouchableOpacity testID="show-cart-btn" style={s.cartBarLeft} onPress={() => setShowCart(true)}>
              <LinearGradient colors={[Colors.primary, Colors.secondary]} style={s.cartCountBubble}>
                <Text style={s.cartCountText}>{cartCount}</Text>
              </LinearGradient>
              <Text style={s.cartLabel}>Warenkorb</Text>
            </TouchableOpacity>
            <Text style={s.cartTotal}>{formatCurrency(cartTotal)}</Text>
            <TouchableOpacity testID="checkout-btn" style={s.checkoutBtn} onPress={() => setShowCheckout(true)}>
              <Text style={s.checkoutText}>Kassieren</Text>
              <Ionicons name="arrow-forward" size={16} color={Colors.background} />
            </TouchableOpacity>
          </BlurView>
        </Animated.View>
      )}

      {/* Cart Modal */}
      <Modal visible={showCart} animationType="slide" transparent>
        <View style={s.overlay}>
          <BlurView intensity={30} tint="dark" style={s.sheet}>
            <View style={s.sheetOverlay} />
            <View style={s.handle} />
            <View style={s.sheetHeader}>
              <Text style={s.sheetTitle}>Warenkorb</Text>
              <TouchableOpacity testID="close-cart-btn" onPress={() => setShowCart(false)}><Ionicons name="close" size={24} color={Colors.textSecondary} /></TouchableOpacity>
            </View>
            <ScrollView style={s.cartList}>
              {cart.map((item, idx) => (
                <Animated.View key={item.product.product_id} entering={FadeInDown.delay(idx * 50)} style={s.cartItem}>
                  <View style={s.cartItemInfo}>
                    <Text style={s.cartItemName}>{item.product.name}</Text>
                    <Text style={s.cartItemSub}>{formatCurrency(item.product.price)} je</Text>
                  </View>
                  <View style={s.cartItemActions}>
                    <TouchableOpacity testID={`cart-minus-${item.product.product_id}`} style={s.qtyBtn} onPress={() => updateQty(item.product.product_id, -1)}>
                      <Ionicons name="remove" size={16} color={Colors.textPrimary} />
                    </TouchableOpacity>
                    <Text style={s.qtyText}>{item.quantity}</Text>
                    <TouchableOpacity testID={`cart-plus-${item.product.product_id}`} style={s.qtyBtn} onPress={() => updateQty(item.product.product_id, 1)}>
                      <Ionicons name="add" size={16} color={Colors.textPrimary} />
                    </TouchableOpacity>
                    <Text style={s.cartItemTotal}>{formatCurrency(item.product.price * item.quantity)}</Text>
                    <TouchableOpacity testID={`cart-remove-${item.product.product_id}`} onPress={() => removeFromCart(item.product.product_id)}>
                      <Ionicons name="trash-outline" size={18} color={Colors.error} />
                    </TouchableOpacity>
                  </View>
                </Animated.View>
              ))}
            </ScrollView>
            <View style={s.cartFooter}>
              <AccentLine />
              <View style={s.cartTotalRow}>
                <Text style={s.cartTotalLabel}>Gesamt</Text>
                <Text style={s.cartTotalValue}>{formatCurrency(cartTotal)}</Text>
              </View>
              <PrimaryButton testID="cart-checkout-btn" title="Kassieren" onPress={() => { setShowCart(false); setShowCheckout(true); }} />
            </View>
          </BlurView>
        </View>
      </Modal>

      {/* Checkout Modal */}
      <Modal visible={showCheckout} animationType="slide" transparent>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={s.overlay}>
          <BlurView intensity={30} tint="dark" style={s.sheet}>
            <View style={s.sheetOverlay} />
            <View style={s.handle} />
            <View style={s.sheetHeader}>
              <Text style={s.sheetTitle}>Zahlung</Text>
              <TouchableOpacity testID="close-checkout-btn" onPress={() => setShowCheckout(false)}><Ionicons name="close" size={24} color={Colors.textSecondary} /></TouchableOpacity>
            </View>
            <View style={s.checkoutCenter}>
              <Text style={s.checkoutAmount}>{formatCurrency(cartTotal)}</Text>
              <Text style={s.checkoutItems}>{cartCount} Artikel</Text>
            </View>
            <View style={s.payMethods}>
              <TouchableOpacity testID="pay-cash-btn" style={s.payBtn} onPress={() => checkout('cash')}>
                <LinearGradient colors={[Colors.success + '20', 'transparent']} style={s.payBtnGrad} />
                <View style={[s.payIcon, { backgroundColor: Colors.successDim }]}><Ionicons name="cash-outline" size={22} color={Colors.success} /></View>
                <Text style={s.payText}>Bargeld</Text>
                <Ionicons name="chevron-forward" size={18} color={Colors.textTertiary} />
              </TouchableOpacity>
              <TouchableOpacity testID="pay-card-btn" style={s.payBtn} onPress={() => checkout('card')}>
                <LinearGradient colors={[Colors.primaryDim, 'transparent']} style={s.payBtnGrad} />
                <View style={[s.payIcon, { backgroundColor: Colors.primaryDim }]}><Ionicons name="card-outline" size={22} color={Colors.primary} /></View>
                <Text style={s.payText}>Karte</Text>
                <Ionicons name="chevron-forward" size={18} color={Colors.textTertiary} />
              </TouchableOpacity>
            </View>
            <View style={s.unpaidSection}>
              <TextInput testID="customer-name-input" style={s.input} placeholder="Kundenname (für Schulden)" placeholderTextColor={Colors.textTertiary} value={customerName} onChangeText={setCustomerName} />
              <TouchableOpacity testID="pay-unpaid-btn" style={s.payBtn} onPress={() => checkout('unpaid')}>
                <LinearGradient colors={[Colors.warningDim, 'transparent']} style={s.payBtnGrad} />
                <View style={[s.payIcon, { backgroundColor: Colors.warningDim }]}><Ionicons name="document-text-outline" size={22} color={Colors.warning} /></View>
                <Text style={s.payText}>Unbezahlt / Schuld</Text>
                <Ionicons name="chevron-forward" size={18} color={Colors.textTertiary} />
              </TouchableOpacity>
            </View>
          </BlurView>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingTop: Spacing.sm, paddingBottom: Spacing.sm },
  screenTitle: { fontSize: 28, fontWeight: '800', color: Colors.textPrimary, letterSpacing: -0.5 },
  screenSub: { fontSize: 13, color: Colors.textTertiary, marginTop: 2 },
  voidBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 12, paddingVertical: 8, borderRadius: Radius.sm, backgroundColor: Colors.errorDim },
  voidText: { color: Colors.error, fontSize: 13, fontWeight: '600' },
  searchWrap: { flexDirection: 'row', alignItems: 'center', marginHorizontal: 20, marginBottom: Spacing.sm, backgroundColor: Colors.surfaceGlass, borderRadius: Radius.md, borderWidth: 1, borderColor: Colors.border, paddingHorizontal: 14, height: 48 },
  searchInput: { flex: 1, color: Colors.textPrimary, fontSize: 15, marginLeft: 10 },
  catScroll: { maxHeight: 40, marginBottom: Spacing.sm },
  catRow: { paddingHorizontal: 20, gap: 8 },
  catChip: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: Radius.full, backgroundColor: Colors.surfaceGlass, borderWidth: 1, borderColor: Colors.border },
  catChipActive: { backgroundColor: Colors.primaryDim, borderColor: Colors.primary + '40' },
  catText: { color: Colors.textSecondary, fontSize: 13, fontWeight: '600' },
  catTextActive: { color: Colors.primary },
  gridRow: { justifyContent: 'flex-start', gap: 10, paddingHorizontal: 20 },
  gridContent: { paddingBottom: 140, gap: 10 },
  productCard: { flex: 1, maxWidth: '31%', backgroundColor: Colors.surfaceGlass, borderRadius: Radius.lg, borderWidth: 1, borderColor: Colors.border, padding: 14, minHeight: 120, justifyContent: 'space-between' },
  productCardActive: { borderColor: Colors.primary + '50', backgroundColor: Colors.primaryDim },
  prodName: { color: Colors.textPrimary, fontSize: 13, fontWeight: '700', marginBottom: 6, lineHeight: 17 },
  prodPrice: { color: Colors.primary, fontSize: 17, fontWeight: '800', fontFamily: Fonts.mono },
  stockRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 6 },
  stockDot: { width: 6, height: 6, borderRadius: 3 },
  stockText: { color: Colors.textTertiary, fontSize: 11, fontFamily: Fonts.mono },
  cartBadge: { position: 'absolute', top: -8, right: -8, backgroundColor: Colors.primary, borderRadius: 12, minWidth: 24, height: 24, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6, zIndex: 10 },
  cartBadgeText: { color: Colors.background, fontSize: 12, fontWeight: '800' },
  lowBadge: { position: 'absolute', top: 8, left: 8 },
  cartBar: { position: 'absolute', bottom: 0, left: 0, right: 0, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 14, overflow: 'hidden' },
  cartBarOverlay: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(4, 6, 15, 0.6)' },
  cartBarLeft: { flexDirection: 'row', alignItems: 'center', gap: 10, zIndex: 1 },
  cartCountBubble: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  cartCountText: { color: '#FFF', fontSize: 14, fontWeight: '800' },
  cartLabel: { color: Colors.textSecondary, fontSize: 14, fontWeight: '500' },
  cartTotal: { flex: 1, textAlign: 'right', color: Colors.textPrimary, fontSize: 20, fontWeight: '800', fontFamily: Fonts.mono, marginRight: 14, zIndex: 1 },
  checkoutBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: Colors.primary, paddingHorizontal: 22, paddingVertical: 12, borderRadius: Radius.md, zIndex: 1 },
  checkoutText: { color: Colors.background, fontSize: 15, fontWeight: '800' },
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' },
  sheet: { borderTopLeftRadius: Radius.xl, borderTopRightRadius: Radius.xl, maxHeight: '82%', paddingBottom: 40, overflow: 'hidden' },
  sheetOverlay: { ...StyleSheet.absoluteFillObject, backgroundColor: Colors.surface },
  handle: { width: 36, height: 4, borderRadius: 2, backgroundColor: Colors.textTertiary, alignSelf: 'center', marginTop: 10, marginBottom: 8 },
  sheetHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingBottom: 14, borderBottomWidth: 1, borderBottomColor: Colors.border },
  sheetTitle: { fontSize: 20, fontWeight: '800', color: Colors.textPrimary },
  cartList: { paddingHorizontal: 20 },
  cartItem: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: Colors.borderLight },
  cartItemInfo: { flex: 1, marginRight: 12 },
  cartItemName: { color: Colors.textPrimary, fontSize: 15, fontWeight: '600' },
  cartItemSub: { color: Colors.textTertiary, fontSize: 13, fontFamily: Fonts.mono, marginTop: 2 },
  cartItemActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  qtyBtn: { width: 34, height: 34, borderRadius: 17, backgroundColor: Colors.surfaceGlass, borderWidth: 1, borderColor: Colors.border, alignItems: 'center', justifyContent: 'center' },
  qtyText: { color: Colors.textPrimary, fontSize: 17, fontWeight: '700', fontFamily: Fonts.mono, minWidth: 22, textAlign: 'center' },
  cartItemTotal: { color: Colors.primary, fontSize: 14, fontWeight: '700', fontFamily: Fonts.mono, minWidth: 60, textAlign: 'right' },
  cartFooter: { paddingHorizontal: 20, paddingTop: 16, gap: 14 },
  cartTotalRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  cartTotalLabel: { color: Colors.textSecondary, fontSize: 16, fontWeight: '500' },
  cartTotalValue: { color: Colors.textPrimary, fontSize: 28, fontWeight: '800', fontFamily: Fonts.mono },
  checkoutCenter: { alignItems: 'center', paddingVertical: Spacing.xl },
  checkoutAmount: { fontSize: 40, fontWeight: '800', color: Colors.textPrimary, fontFamily: Fonts.mono },
  checkoutItems: { color: Colors.textTertiary, fontSize: 14, marginTop: 4 },
  payMethods: { paddingHorizontal: 20, gap: 10 },
  payBtn: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: Colors.surfaceGlass, borderRadius: Radius.lg, borderWidth: 1, borderColor: Colors.border, padding: 16, height: 64, overflow: 'hidden' },
  payBtnGrad: { ...StyleSheet.absoluteFillObject },
  payIcon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  payText: { flex: 1, color: Colors.textPrimary, fontSize: 16, fontWeight: '600' },
  unpaidSection: { paddingHorizontal: 20, paddingTop: 14, gap: 10 },
  input: { backgroundColor: Colors.surfaceGlass, borderRadius: Radius.md, borderWidth: 1, borderColor: Colors.border, paddingHorizontal: 16, height: 52, color: Colors.textPrimary, fontSize: 16 },
});
