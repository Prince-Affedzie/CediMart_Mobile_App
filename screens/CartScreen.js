import React, { useState, useCallback } from 'react';
import {
  View, Text, ScrollView, StyleSheet, TouchableOpacity, Image,
  ActivityIndicator, Alert, RefreshControl, Modal, Animated,
  StatusBar, Dimensions, Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const { width } = Dimensions.get('window');

// ─── Navy / Orange / White Palette ─────────────────────────────────────────
const C = {
  // Foundation
  bg:           '#FFFFFF',
  surface:      '#FFFFFF',
  elev:         '#F3F5F8',
  border:       '#E4E8EE',

  // Text
  t1:           '#14213D',
  t2:           '#4B5A75',
  t3:           '#7D8797',

  // Brand — navy (structural)
  brand:        '#0F2347',
  brandL:       '#1B3566',
  brandD:       '#0A1833',
  brandBg:      '#F3F5F8',
  brandBorder:  '#D9DFE8',

  // Accent — orange (buttons + primary actions)
  accent:       '#EA580C',
  accentL:      '#F97316',
  accentBg:     '#FFF1E3',
  accentBorder: '#FBD5B0',

  // Semantic
  success:      '#059669',
  successBg:    '#ECFDF5',
  successBorder:'#A7F3D0',
  danger:       '#DC2626',
  dangerBg:     '#FEF2F2',
  dangerBorder: '#FECACA',
  info:         '#0F2347',      // navy — no stray blue
  infoBg:       '#F3F5F8',
  infoBorder:   '#D9DFE8',

  white:        '#FFFFFF',
  black:        '#000000',
};

const CartScreen = () => {
  const navigation = useNavigation();
  const { bottom, top } = useSafeAreaInsets();
  const {
    cartItems, cartTotal, cartCount, updateQuantity,
    removeFromCart, clearCart, loading: cartContextLoading, refreshCart,
  } = useCart();
  const { isAuthenticated } = useAuth();

  const [refreshing, setRefreshing] = useState(false);
  const [updatingItemId, setUpdatingItemId] = useState(null);
  const [removingItemId, setRemovingItemId] = useState(null);
  const [checkoutLoading, setCheckoutLoading] = useState(false);
  const [screenLoading, setScreenLoading] = useState(true);
  const [fadeAnim] = useState(new Animated.Value(0));

  useFocusEffect(
    useCallback(() => {
      setScreenLoading(true);
      const loadData = async () => {
        try { await refreshCart(); } catch (error) { console.error('Error loading cart:', error); }
        finally {
          Animated.timing(fadeAnim, { toValue: 1, duration: 380, useNativeDriver: true }).start();
          setScreenLoading(false);
        }
      };
      loadData();
      return () => { fadeAnim.setValue(0); };
    }, [])
  );

  const onRefresh = async () => { setRefreshing(true); await refreshCart(); setRefreshing(false); };

  const handleUpdateQuantity = async (productId, newQuantity) => {
    if (newQuantity < 1) return;
    setUpdatingItemId(productId);
    try { await updateQuantity(productId, newQuantity); await refreshCart(); }
    catch (error) { Alert.alert('Error', error.message || 'Failed to update quantity'); }
    finally { setUpdatingItemId(null); }
  };

  const handleRemoveItem = async (productId, productName) => {
    Alert.alert('Remove Item', `Remove ${productName} from cart?`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: async () => {
        setRemovingItemId(productId);
        try { await removeFromCart(productId); await refreshCart(); }
        catch (error) { Alert.alert('Error', error.message || 'Failed to remove item'); }
        finally { setRemovingItemId(null); }
      }},
    ]);
  };

  const handleClearCart = () => {
    if (cartItems.length === 0) return;
    Alert.alert('Clear Cart', 'Remove all items from your cart?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Clear All', style: 'destructive', onPress: async () => {
        try { setScreenLoading(true); await clearCart(); await refreshCart(); }
        catch (error) { Alert.alert('Error', error.message || 'Failed to clear cart'); }
        finally { setScreenLoading(false); }
      }},
    ]);
  };

  const handleCheckout = async () => {
    if (cartItems.length === 0) { Alert.alert('Empty Cart', 'Your cart is empty. Add some items first!'); return; }
    if (!isAuthenticated) { Alert.alert('Login Required', 'Please login to proceed with checkout.', [{ text: 'Continue Shopping', style: 'cancel' }, { text: 'Login', onPress: () => navigation.navigate('Login') }]); return; }
    setCheckoutLoading(true);
    setTimeout(() => { setCheckoutLoading(false); navigation.navigate('Order'); }, 800);
  };

  const getProductData = (item) => {
    const product = item.product || item;
    return {
      id: product._id || product.id || item.productId || item.id,
      name: product.name || item.name || 'Unnamed Product',
      price: product.price || item.price || 0,
      image: product.image || product.images?.[0] || item.image || 'https://placehold.co/100x100/F3F5F8/7D8797?text=No+Image',
      unit: product.unit || item.unit || 'piece',
      stock: product.countInStock || product.stock || 100,
      quantity: item.quantity || 1,
    };
  };

  const calculateItemTotal = (item) => { const p = getProductData(item); return p.quantity * p.price; };

  // ── LOADING ──
  if (screenLoading) {
    return (
      <View style={styles.screen}>
        <StatusBar barStyle="dark-content" backgroundColor={C.bg} />
        <SafeAreaView edges={['top']} style={styles.floatingNav}>
          <TouchableOpacity style={styles.navBtn} onPress={() => navigation.goBack()}>
            <Ionicons name="chevron-back" size={22} color={C.t1} />
          </TouchableOpacity>
        </SafeAreaView>
        <View style={styles.loadingBody}>
          <View style={styles.loadingIconWrap}>
            <ActivityIndicator size="large" color={C.accent} />
          </View>
          <Text style={styles.loadingTitle}>Loading your cart</Text>
          <Text style={styles.loadingSub}>Fetching items and latest prices…</Text>
        </View>
      </View>
    );
  }

// ── NOT AUTHENTICATED ──
if (!isAuthenticated) {
  return (
    <View style={styles.screen}>
      <StatusBar barStyle="dark-content" backgroundColor={C.bg} />
      <SafeAreaView edges={['top']} style={{ zIndex: 10 }}>
        <View style={styles.navRow}>
          <TouchableOpacity style={styles.navBtn} onPress={() => navigation.goBack()}>
            <Ionicons name="chevron-back" size={22} color={C.t1} />
          </TouchableOpacity>
          <Text style={styles.navTitle}>My Cart</Text>
          <View style={{ width: 42 }} />
        </View>
      </SafeAreaView>
      <Animated.View style={[styles.emptyWrap, { opacity: fadeAnim }]}>
        <View style={styles.authPromptCard}>
          {/* Icon */}
          <View style={styles.authPromptIcon}>
            <Ionicons name="cart-outline" size={48} color={C.brand} />
          </View>

          <Text style={styles.authPromptTitle}>See your cart</Text>
          <Text style={styles.authPromptSubtitle}>
            Login or create an account to view your saved items, track orders, and enjoy secure checkout.
          </Text>

          {/* Buttons */}
          <TouchableOpacity
            style={styles.authLoginBtn}
            onPress={() => navigation.navigate('Login')}
            activeOpacity={0.85}
          >
            <Ionicons name="log-in-outline" size={18} color="#fff" />
            <Text style={styles.authLoginBtnText}>Login</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.authSignupBtn}
            onPress={() => navigation.navigate('SignUp')}
            activeOpacity={0.85}
          >
            <Text style={styles.authSignupBtnText}>Create an Account</Text>
          </TouchableOpacity>
        </View>
      </Animated.View>
    </View>
  );
}

  // ── EMPTY CART ──
  if (cartItems.length === 0) {
    return (
      <View style={styles.screen}>
        <StatusBar barStyle="dark-content" backgroundColor={C.bg} />
        <SafeAreaView edges={['top']} style={{ zIndex: 10 }}>
          <View style={styles.navRow}>
            <TouchableOpacity style={styles.navBtn} onPress={() => navigation.goBack()}>
              <Ionicons name="chevron-back" size={22} color={C.t1} />
            </TouchableOpacity>
            <Text style={styles.navTitle}>My Cart</Text>
            <View style={{ width: 42 }} />
          </View>
        </SafeAreaView>
        <Animated.View style={[styles.emptyWrap, { opacity: fadeAnim }]}>
          <View style={styles.emptyIconBg}>
            <Ionicons name="cart-outline" size={44} color={C.brand} />
          </View>
          <Text style={styles.emptyTitle}>Your cart is empty</Text>
          <Text style={styles.emptySub}>You haven't added any fresh products yet. Start browsing!</Text>
          <TouchableOpacity style={styles.browseBtn} onPress={() => navigation.navigate('MainTabs', { screen: 'Products' })} activeOpacity={0.85}>
            <Ionicons name="storefront-outline" size={18} color="#fff" />
            <Text style={styles.browseBtnText}>Browse Products</Text>
          </TouchableOpacity>
        </Animated.View>
      </View>
    );
  }

  // ── CART ITEM ──
  const renderCartItem = (item, index) => {
    const p = getProductData(item);
    const isUpdating = updatingItemId === p.id;
    const isRemoving = removingItemId === p.id;
    const lineTotal = calculateItemTotal(item).toFixed(2);

    return (
      <Animated.View key={`${p.id}-${index}`} style={[styles.cartCard, { opacity: fadeAnim }]}>
        <TouchableOpacity onPress={() => navigation.navigate('ProductDetail', { productId: p.id, product: item.product || item })} activeOpacity={0.85}>
          <Image source={{ uri: p.image }} style={styles.itemImage} resizeMode="cover" />
        </TouchableOpacity>
        <View style={styles.itemBody}>
          <TouchableOpacity onPress={() => navigation.navigate('ProductDetail', { productId: p.id, product: item.product || item })} activeOpacity={0.8}>
            <Text style={styles.itemName} numberOfLines={2}>{p.name}</Text>
          </TouchableOpacity>
          <Text style={styles.itemUnitPrice}>GH₵ {p.price.toFixed(2)} / {p.unit}</Text>
          <View style={styles.itemFooter}>
            <View style={styles.stepper}>
              <TouchableOpacity style={[styles.stepBtn, p.quantity <= 1 && styles.stepBtnDisabled]} onPress={() => handleUpdateQuantity(p.id, p.quantity - 1)} disabled={p.quantity <= 1 || isUpdating || screenLoading}>
                <Ionicons name="remove" size={16} color={p.quantity <= 1 ? C.t3 : C.brand} />
              </TouchableOpacity>
              <View style={styles.stepCount}>
                {isUpdating ? <ActivityIndicator size="small" color={C.brand} /> : <Text style={styles.stepNum}>{p.quantity}</Text>}
              </View>
              <TouchableOpacity style={[styles.stepBtn, p.quantity >= p.stock && styles.stepBtnDisabled]} onPress={() => handleUpdateQuantity(p.id, p.quantity + 1)} disabled={p.quantity >= p.stock || isUpdating || screenLoading}>
                <Ionicons name="add" size={16} color={p.quantity >= p.stock ? C.t3 : C.brand} />
              </TouchableOpacity>
            </View>
            <Text style={styles.lineTotal}>GH₵ {lineTotal}</Text>
          </View>
        </View>
        <TouchableOpacity style={styles.removeBtn} onPress={() => handleRemoveItem(p.id, p.name)} disabled={isRemoving || screenLoading} activeOpacity={0.7}>
          {isRemoving ? <ActivityIndicator size="small" color={C.danger} /> : <Ionicons name="trash-outline" size={17} color={C.danger} />}
        </TouchableOpacity>
      </Animated.View>
    );
  };

  return (
    <View style={styles.screen}>
      <StatusBar barStyle="dark-content" backgroundColor={C.bg} />
      <SafeAreaView edges={['top']} style={styles.floatingNavSafe}>
        <View style={styles.navRow}>
          <View style={styles.navCenter}>
            <Text style={styles.navTitle}>My Cart</Text>
            {cartCount > 0 && <View style={styles.navBadge}><Text style={styles.navBadgeText}>{cartCount}</Text></View>}
          </View>
          <TouchableOpacity style={[styles.navBtn, styles.navBtnClear]} onPress={handleClearCart} disabled={screenLoading} activeOpacity={0.75}>
            <Ionicons name="trash-outline" size={17} color={C.danger} />
          </TouchableOpacity>
        </View>
      </SafeAreaView>

      <Modal transparent visible={checkoutLoading} animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <ActivityIndicator size="large" color={C.accent} />
            <Text style={styles.modalTitle}>Preparing your order</Text>
            <Text style={styles.modalSub}>Please wait a moment…</Text>
          </View>
        </View>
      </Modal>

      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[C.brand]} tintColor={C.brand} />}
        showsVerticalScrollIndicator={false}
      >

        <View style={styles.itemsBlock}>{cartItems.map((item, index) => renderCartItem(item, index))}</View>

        <Animated.View style={[styles.deliveryCard, { opacity: fadeAnim }]}>
          <View style={styles.deliveryCardHeader}>
            <View style={styles.deliveryCardIcon}><Ionicons name="bicycle-outline" size={18} color={C.brand} /></View>
            <Text style={styles.deliveryCardTitle}>Delivery Info</Text>
          </View>
          <View style={styles.deliveryItems}>
            {['Delivery fee (GH₵ 10–70) paid to rider on delivery', 'Same-day delivery available', 'Flexible delivery scheduling at checkout'].map((txt, i) => (
              <View key={i} style={styles.deliveryItem}>
                <View style={styles.deliveryDot} />
                <Text style={styles.deliveryItemText}>{txt}</Text>
              </View>
            ))}
          </View>
        </Animated.View>
        <View style={{ height: 180 }} />
      </ScrollView>

      <Animated.View style={[styles.checkoutBar, { paddingBottom: Math.max(bottom, 16), opacity: fadeAnim }]}>
        <View style={styles.checkoutSummary}>
          <View style={styles.checkoutLeft}>
            <Text style={styles.checkoutItemCount}>{cartCount} item{cartCount !== 1 ? 's' : ''}</Text>
            <View style={styles.checkoutSep} />
            <View style={styles.checkoutDeliveryWrap}>
              <Ionicons name="bicycle-outline" size={12} color={C.t2} />
              <Text style={styles.checkoutDeliveryLabel}>GH₵ 20–80 delivery</Text>
            </View>
          </View>
          <Text style={styles.checkoutTotal}>GH₵ {cartTotal.toFixed(2)}</Text>
        </View>
        <View style={styles.checkoutNote}>
          <Ionicons name="information-circle-outline" size={12} color={C.accent} />
          <Text style={styles.checkoutNoteText}>Delivery fee paid separately to rider — not included above</Text>
        </View>
        <TouchableOpacity style={[styles.checkoutBtn, (checkoutLoading || cartItems.length === 0) && styles.checkoutBtnDisabled]} onPress={handleCheckout} disabled={checkoutLoading || cartItems.length === 0} activeOpacity={0.88}>
          {checkoutLoading ? (
            <><ActivityIndicator size="small" color="#fff" /><Text style={styles.checkoutBtnText}>Processing…</Text></>
          ) : (
            <><Ionicons name="lock-closed" size={16} color="#fff" style={{ marginRight: 4 }} /><Text style={styles.checkoutBtnText}>Checkout · GH₵ {cartTotal.toFixed(2)}</Text><Ionicons name="arrow-forward" size={18} color="#fff" /></>
          )}
        </TouchableOpacity>
      </Animated.View>
    </View>
  );
};

// ─── Styles ───────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  floatingNav: { zIndex: 10 },
  floatingNavSafe: { zIndex: 10 },
  navRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 10 },
  navBtn: { width: 42, height: 42, borderRadius: 21, backgroundColor: C.surface, justifyContent: 'center', alignItems: 'center', shadowColor: C.black, shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.06, shadowRadius: 6, elevation: 3, borderWidth: 1, borderColor: C.border },
  navBtnClear: { backgroundColor: C.dangerBg, borderColor: C.dangerBorder, shadowColor: C.danger, shadowOpacity: 0.06 },
  navCenter: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  navTitle: { fontSize: 17, fontWeight: '800', color: C.t1, letterSpacing: 0.1 },
  navBadge: { backgroundColor: C.accent, borderRadius: 11, minWidth: 22, height: 22, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 5 },
  navBadgeText: { color: '#fff', fontSize: 12, fontWeight: '800' },

  loadingBody: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 40 },
  loadingIconWrap: { width: 80, height: 80, borderRadius: 40, backgroundColor: C.brandBg, justifyContent: 'center', alignItems: 'center', marginBottom: 18 },
  loadingTitle: { fontSize: 18, fontWeight: '800', color: C.brand, marginBottom: 6 },
  loadingSub: { fontSize: 13, color: C.t3, textAlign: 'center' },

  emptyWrap: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 40 },
  emptyIconBg: { width: 100, height: 100, borderRadius: 50, backgroundColor: C.brandBg, justifyContent: 'center', alignItems: 'center', marginBottom: 24 },
  emptyTitle: { fontSize: 22, fontWeight: '800', color: C.t1, marginBottom: 10, textAlign: 'center' },
  emptySub: { fontSize: 14, color: C.t3, textAlign: 'center', lineHeight: 21, marginBottom: 32 },
  browseBtn: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: C.accent, paddingVertical: 14, paddingHorizontal: 28, borderRadius: 14, shadowColor: C.accent, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.25, shadowRadius: 8, elevation: 4 },
  browseBtnText: { color: '#fff', fontSize: 15, fontWeight: '700' },

  scroll: { flex: 1 },
  scrollContent: { paddingBottom: 20 },
  pageHeader: { paddingHorizontal: 20, paddingTop: 6, paddingBottom: 16 },
  pageTitle: { fontSize: 30, fontWeight: '900', color: C.t1, letterSpacing: -0.5 },
  pageSubtitle: { fontSize: 14, color: C.t3, marginTop: 3, fontWeight: '500' },

  itemsBlock: { paddingHorizontal: 16, gap: 10 },
  cartCard: { flexDirection: 'row', alignItems: 'flex-start', backgroundColor: C.surface, borderRadius: 18, padding: 14, shadowColor: C.brand, shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.04, shadowRadius: 8, elevation: 2, gap: 12, borderWidth: 1, borderColor: C.border },
  itemImage: { width: 88, height: 88, borderRadius: 14, backgroundColor: C.elev },
  itemBody: { flex: 1 },
  itemName: { fontSize: 14, fontWeight: '700', color: C.t1, lineHeight: 20, marginBottom: 5 },
  itemUnitPrice: { fontSize: 12, color: C.t3, fontWeight: '500', marginBottom: 10 },
  itemFooter: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  stepper: { flexDirection: 'row', alignItems: 'center', backgroundColor: C.elev, borderRadius: 20, padding: 3, gap: 2, borderWidth: 1, borderColor: C.border },
  stepBtn: { width: 30, height: 30, borderRadius: 15, backgroundColor: C.surface, justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: C.border },
  stepBtnDisabled: { opacity: 0.35 },
  stepCount: { minWidth: 34, alignItems: 'center' },
  stepNum: { fontSize: 14, fontWeight: '700', color: C.t1 },
  lineTotal: { fontSize: 16, fontWeight: '800', color: C.accent },
  removeBtn: { width: 34, height: 34, borderRadius: 17, backgroundColor: C.dangerBg, justifyContent: 'center', alignItems: 'center', flexShrink: 0, borderWidth: 1, borderColor: C.dangerBorder },

  deliveryCard: { backgroundColor: C.surface, marginHorizontal: 16, marginTop: 16, borderRadius: 18, padding: 18, shadowColor: C.brand, shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.04, shadowRadius: 8, elevation: 2, borderWidth: 1, borderColor: C.border },
  deliveryCardHeader: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 14 },
  deliveryCardIcon: { width: 36, height: 36, borderRadius: 10, backgroundColor: C.brandBg, justifyContent: 'center', alignItems: 'center' },
  deliveryCardTitle: { fontSize: 15, fontWeight: '700', color: C.t1 },
  deliveryItems: { gap: 8 },
  deliveryItem: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  deliveryDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: C.success, marginTop: 5, flexShrink: 0 },
  deliveryItemText: { flex: 1, fontSize: 13, color: C.t2, lineHeight: 19 },

  checkoutBar: { position: 'absolute', bottom: 0, left: 0, right: 0, backgroundColor: C.surface, paddingHorizontal: 16, paddingTop: 16, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: C.border, shadowColor: C.brand, shadowOffset: { width: 0, height: -6 }, shadowOpacity: 0.06, shadowRadius: 14, elevation: 18 },
  checkoutSummary: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 },
  checkoutLeft: { flexDirection: 'row', alignItems: 'center', gap: 0 },
  checkoutItemCount: { fontSize: 13, color: C.t3, fontWeight: '600' },
  checkoutSep: { width: 1, height: 16, backgroundColor: C.border, marginHorizontal: 10 },
  checkoutDeliveryWrap: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  checkoutDeliveryLabel: { fontSize: 12, color: C.t2, fontWeight: '600' },
  checkoutTotal: { fontSize: 24, fontWeight: '900', color: C.t1, letterSpacing: -0.5 },
  checkoutNote: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: C.accentBg, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 7, marginBottom: 6 },
  checkoutNoteText: { flex: 1, fontSize: 11, color: C.accent, lineHeight: 15 },
  checkoutBtn: { backgroundColor: C.accent, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 17, borderRadius: 16, gap: 8, shadowColor: C.accent, shadowOffset: { width: 0, height: 5 }, shadowOpacity: 0.25, shadowRadius: 10, elevation: 6 },
  checkoutBtnDisabled: { backgroundColor: C.accentBorder, shadowOpacity: 0 },
  checkoutBtnText: { color: '#fff', fontSize: 16, fontWeight: '800' },

  modalOverlay: { flex: 1, backgroundColor: 'rgba(10, 24, 51, 0.5)', justifyContent: 'center', alignItems: 'center' },
  modalCard: { backgroundColor: C.surface, borderRadius: 22, padding: 32, alignItems: 'center', width: width * 0.78, maxWidth: 300, shadowColor: C.brand, shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.12, shadowRadius: 16, elevation: 12 },
  modalTitle: { fontSize: 18, fontWeight: '800', color: C.t1, marginTop: 18, marginBottom: 6 },
  modalSub: { fontSize: 13, color: C.t3, textAlign: 'center' },

  // ── Auth prompt card ────────────────────────────────────────────────────
  authPromptCard: {
    backgroundColor: C.surface,
    borderRadius: 24,
    padding: 32,
    alignItems: 'center',
    width: '100%',
    maxWidth: 360,
    shadowColor: C.brand,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 4,
    borderWidth: 1,
    borderColor: C.border,
  },
  authPromptIcon: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: C.brandBg,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
  },
  authPromptTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: C.t1,
    marginBottom: 8,
  },
  authPromptSubtitle: {
    fontSize: 14,
    color: C.t2,
    textAlign: 'center',
    lineHeight: 21,
    marginBottom: 24,
  },
  authFeatures: {
    width: '100%',
    gap: 12,
    marginBottom: 28,
    paddingHorizontal: 8,
  },
  authFeatureRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  authFeatureText: {
    fontSize: 14,
    color: C.t1,
    fontWeight: '500',
  },
  authLoginBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: C.accent,
    width: '100%',
    paddingVertical: 15,
    borderRadius: 14,
    marginBottom: 12,
    shadowColor: C.accent,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 4,
  },
  authLoginBtnText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
  },
  authSignupBtn: {
    width: '100%',
    paddingVertical: 14,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: C.brand,
    alignItems: 'center',
  },
  authSignupBtnText: {
    color: C.brand,
    fontSize: 15,
    fontWeight: '700',
  },
});

export default CartScreen;