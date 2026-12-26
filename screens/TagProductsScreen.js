// src/screens/main/TagProductsScreen.js
import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  View, Text, FlatList, TouchableOpacity, Image, StyleSheet,
  ActivityIndicator, RefreshControl, Dimensions, StatusBar,
  Animated, ImageBackground, Alert, Modal, TouchableWithoutFeedback,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute } from '@react-navigation/native';
import { getProductsByTag } from '../apis/productApi';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import ProductCard from '../components/ProductCard';

const { width } = Dimensions.get('window');
const CARD_WIDTH = (width - 44) / 2;

// ─── Navy + Orange Palette ──────────────────────────────────────────────────
const C = {
  bg:           '#FFFFFF',
  surface:      '#FFFFFF',
  elev:         '#F3F5F8',
  t1:           '#14213D',
  t2:           '#4B5A75',
  t3:           '#7D8797',
  brand:        '#0F2347',
  brandL:       '#1B3566',
  brandD:       '#0A1833',
  brandBg:      '#F3F5F8',
  brandBorder:  '#D9DFE8',
  accent:       '#EA580C',
  accentL:      '#F97316',
  accentBg:     '#FFF1E3',
  accentBorder: '#FBD5B0',
  success:      '#059669',
  successBg:    '#ECFDF5',
  successBorder:'#A7F3D0',
  danger:       '#DC2626',
  dangerBg:     '#FEF2F2',
  dangerBorder: '#FECACA',
  info:         '#0F2347',
  infoBg:       '#F3F5F8',
  infoBorder:   '#D9DFE8',
  purple:       '#7E22CE',
  purpleBg:     '#F3E8FF',
  rose:         '#BE185D',
  roseBg:       '#FCE7F3',
  white:        '#FFFFFF',
  black:        '#000000',
};

// ─────────────────────────────────────────────────────────────────────────────
// STATIC CONFIG — per-tag identity
// ─────────────────────────────────────────────────────────────────────────────

const TAG_CONFIG = {
  'featured':         { label: 'Featured',         icon: 'star',        accent: '#D97706', accentBg: C.accentBg,  headerBg: ['#EA580C', '#F97316'], heroEmoji: '⭐' },
  'urgent-sale':      { label: 'Urgent Sales',      icon: 'flash',       accent: C.danger,    accentBg: C.dangerBg,  headerBg: ['#991B1B', '#DC2626'], heroEmoji: '⚡' },
  'popular':          { label: 'Popular',           icon: 'trending-up', accent: C.purple,    accentBg: C.purpleBg,  headerBg: ['#581C87', '#7E22CE'], heroEmoji: '🔥' },
  'discounted':       { label: 'Discounted',        icon: 'pricetag',    accent: C.brand,     accentBg: C.brandBg,   headerBg: ['#0F2347', '#1B3566'], heroEmoji: '🏷️' },
  'new-arrival':      { label: 'New Arrivals',      icon: 'sparkles',    accent: C.info,      accentBg: C.infoBg,    headerBg: ['#0369A1', '#0284C7'], heroEmoji: '✨' },
  'student-favorite': { label: 'Student Favorites', icon: 'heart',       accent: C.rose,      accentBg: C.roseBg,    headerBg: ['#9D174D', '#BE185D'], heroEmoji: '🎓' },
};

const HERO_BACKGROUND_IMAGE = 'https://res.cloudinary.com/duv3qvvjz/image/upload/v1790335121/hero_flyer_1_1_ney3mo.png';

// ─────────────────────────────────────────────────────────────────────────────
// EMPTY STATE
// ─────────────────────────────────────────────────────────────────────────────
const EmptyState = ({ tagConfig, onBrowseAll }) => (
  <View style={s.emptyWrap}>
    <View style={[s.emptyIconBg, { backgroundColor: tagConfig.accentBg }]}>
      <Text style={{ fontSize: 42 }}>{tagConfig.heroEmoji}</Text>
    </View>
    <Text style={s.emptyTitle}>No {tagConfig.label} listings</Text>
    <Text style={s.emptySub}>
      There are no products with this tag right now.{'\n'}Check back soon!
    </Text>
    <TouchableOpacity
      style={[s.browseBtn, { backgroundColor: C.accent }]}
      onPress={onBrowseAll}
      activeOpacity={0.88}
    >
      <Ionicons name="grid-outline" size={16} color="#fff" />
      <Text style={s.browseBtnText}>Browse All Listings</Text>
    </TouchableOpacity>
  </View>
);

// ─────────────────────────────────────────────────────────────────────────────
// MAIN SCREEN
// ─────────────────────────────────────────────────────────────────────────────
const TagProductsScreen = () => {
  const navigation = useNavigation();
  const route      = useRoute();
  const { tag }    = route.params;

  const { addToCart, updateQuantity, removeFromCart, cartItems } = useCart();
  const { isAuthenticated } = useAuth();

  const [products,   setProducts]   = useState([]);
  const [loading,    setLoading]    = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error,      setError]      = useState(null);
  const [addingProductId, setAddingProductId] = useState(null);
  const [updatingProductId, setUpdatingProductId] = useState(null);

  // ── Feedback state (new) ───────────────────────────────────────────────
  const [successModalVisible, setSuccessModalVisible] = useState(false);
  const [addedProductName, setAddedProductName] = useState('');

  const tagConfig  = TAG_CONFIG[tag] || { label: tag, icon: 'pricetag', accent: C.brand, accentBg: C.brandBg, headerBg: [C.brandD, C.brand], heroEmoji: '🏷️' };

  const scrollY      = useRef(new Animated.Value(0)).current;
  const headerScale  = scrollY.interpolate({ inputRange: [-80, 0], outputRange: [1.08, 1], extrapolate: 'clamp' });
  const headerOpacity= scrollY.interpolate({ inputRange: [0, 80], outputRange: [1, 0.92], extrapolate: 'clamp' });

  const cardAnims = useRef([...Array(40)].map(() => new Animated.Value(0))).current;

  const animateCards = useCallback((count) => {
    const anims = cardAnims.slice(0, count).map((anim, i) =>
      Animated.timing(anim, { toValue: 1, duration: 280, delay: i * 55, useNativeDriver: true })
    );
    Animated.stagger(40, anims).start();
  }, [cardAnims]);

  const fetchProducts = useCallback(async () => {
    try {
      setError(null);
      const res = await getProductsByTag(tag);
      if (res?.data?.success) {
        const data = res.data.data || [];
        setProducts(data);
        cardAnims.forEach(a => a.setValue(0));
        setTimeout(() => animateCards(data.length), 80);
      } else {
        setError('Failed to load products.');
      }
    } catch (err) {
      setError(err?.response?.data?.message || 'Something went wrong.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [tag, animateCards]);

  useEffect(() => { fetchProducts(); }, [fetchProducts]);

  const onRefresh = () => { setRefreshing(true); fetchProducts(); };

  const handleProductPress = (product) =>
    navigation.navigate('ProductDetail', { productId: product._id, product });

  // ── Cart quantity map ───────────────────────────────────────────────────
  const cartQtyMap = useCallback(() => {
    const map = {};
    (cartItems || []).forEach(i => {
      const id = i.product?._id || i.productId || i.id;
      if (id) map[id] = i.quantity ?? 0;
    });
    return map;
  }, [cartItems])();

  // ── Add to cart ─────────────────────────────────────────────────────────
  const handleAddToCart = useCallback(async (product) => {
    if (!isAuthenticated) {
      Alert.alert('Login Required', 'Please sign in to add items to your cart.', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Login', onPress: () => navigation.navigate('Login') },
      ]);
      return;
    }
    if ((product.countInStock ?? 0) <= 0) {
      Alert.alert('Unavailable', `${product.name} is no longer available.`);
      return;
    }
    try {
      const id = product._id || product.id;
      setAddingProductId(id);
      await addToCart(id, 1);

      // ── Success feedback ─────────────────────────────────────────────
      setAddedProductName(product.name);
      setSuccessModalVisible(true);
    } catch (err) {
      // ── Failure feedback ─────────────────────────────────────────────
      console.error('Add to cart error:', err);
      Alert.alert(
        'Could not add to cart',
        err?.message || 'Something went wrong. Please try again.'
      );
    } finally {
      setAddingProductId(null);
    }
  }, [isAuthenticated, addToCart, navigation]);

  // ── Qty stepper handler ─────────────────────────────────────────────────
  const handleQtyChange = useCallback(async (product, action) => {
    const productId = product._id || product.id;
    const qty = cartQtyMap[productId] || 0;
    try {
      if (action === 'increase') {
        if (qty >= (product.countInStock ?? 0)) {
          Alert.alert('Stock Limit', `Only ${product.countInStock} unit(s) available.`);
          return;
        }
        setUpdatingProductId(productId);
        await addToCart(productId, 1);
      } else if (action === 'decrease' && qty > 1) {
        setUpdatingProductId(productId);
        await updateQuantity(productId, qty - 1);
      } else if (action === 'decrease' && qty === 1) {
        Alert.alert('Remove Item?', `Remove ${product.name} from cart?`, [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Remove', style: 'destructive',
            onPress: async () => {
              setUpdatingProductId(productId);
              await removeFromCart(productId);
              setUpdatingProductId(null);
            },
          },
        ]);
        return;
      }
    } catch (err) {
      console.error('Qty change error:', err);
      Alert.alert('Error', err?.message || 'Could not update cart.');
    } finally {
      setUpdatingProductId(null);
    }
  }, [cartQtyMap, addToCart, updateQuantity, removeFromCart]);

  // ── Adapters: map screen's item-shaped props onto shared card's API ─────
  const renderItem = ({ item, index }) => {
    const id = item._id || item.id;
    return (
      <Animated.View
        style={{
          opacity: cardAnims[index] || 1,
          transform: [{
            translateY: (cardAnims[index] || new Animated.Value(1)).interpolate({
              inputRange: [0, 1], outputRange: [20, 0],
            }),
          }],
        }}
      >
        <ProductCard
          product={item}
          onPress={handleProductPress}
          onAddToCart={handleAddToCart}
          onIncrease={(p) => handleQtyChange(p, 'increase')}
          onDecrease={(p) => handleQtyChange(p, 'decrease')}
          isAdding={addingProductId === id}
          loading={updatingProductId === id}
          isInCart={(cartQtyMap[id] || 0) > 0}
          quantityInCart={cartQtyMap[id] || 0}
          cardWidth={CARD_WIDTH}
        />
      </Animated.View>
    );
  };

  const renderListHeader = () => (
    <>
      {error && (
        <View style={[s.errorBanner, { backgroundColor: C.dangerBg, borderColor: C.dangerBorder }]}>
          <Ionicons name="alert-circle-outline" size={15} color={C.danger} />
          <Text style={[s.errorText, { color: C.danger }]}>{error}</Text>
          <TouchableOpacity onPress={fetchProducts} hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}>
            <Text style={[s.retryLink, { color: C.brand }]}>Retry</Text>
          </TouchableOpacity>
        </View>
      )}
    </>
  );

  if (loading && !refreshing) {
    return (
      <View style={s.root}>
        <StatusBar barStyle="light-content" backgroundColor="transparent" translucent />
        <Animated.View style={[s.heroHeader, { opacity: headerOpacity, transform: [{ scale: headerScale }] }]}>
          <ImageBackground source={{ uri: HERO_BACKGROUND_IMAGE }} style={s.heroHeaderBg} resizeMode="cover">
            <View style={s.heroHeaderOverlay} />
            <SafeAreaView edges={['top']} style={s.heroHeaderInner}>
              <TouchableOpacity onPress={() => navigation.goBack()} style={s.backBtn}>
                <Ionicons name="chevron-back" size={22} color="#fff" />
              </TouchableOpacity>
              <View style={s.heroCenter}>
                <Text style={s.heroTitle}>{tagConfig.label}</Text>
              </View>
              <View style={{ width: 42 }} />
            </SafeAreaView>
          </ImageBackground>
        </Animated.View>
        <View style={s.centered}>
          <ActivityIndicator size="large" color={tagConfig.accent} />
          <Text style={s.loadingText}>Loading listings…</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={s.root}>
      <StatusBar barStyle="light-content" backgroundColor="transparent" translucent />

      <Animated.View style={[s.heroHeader, { opacity: headerOpacity, transform: [{ scale: headerScale }] }]}>
        <ImageBackground source={{ uri: HERO_BACKGROUND_IMAGE }} style={s.heroHeaderBg} resizeMode="cover">
          <View style={s.heroHeaderOverlay} />
          <SafeAreaView edges={['top']} style={s.heroHeaderInner}>
            <TouchableOpacity onPress={() => navigation.goBack()} style={s.backBtn}>
              <Ionicons name="chevron-back" size={22} color="#fff" />
            </TouchableOpacity>
            <View style={s.heroCenter}>
              <Text style={s.heroTitle}>{tagConfig.label}</Text>
              <Text style={s.heroSubtitle}>
                {products.length} listing{products.length !== 1 ? 's' : ''}
              </Text>
            </View>
            <View style={{ width: 42 }} />
          </SafeAreaView>
        </ImageBackground>
        <View style={s.headerCurve} />
      </Animated.View>

      <FlatList
        data={products} keyExtractor={item => item._id}
        renderItem={renderItem} numColumns={2}
        columnWrapperStyle={s.columnWrapper}
        ListHeaderComponent={renderListHeader}
        ListEmptyComponent={!loading && <EmptyState tagConfig={tagConfig} onBrowseAll={() => navigation.navigate('Products')} />}
        ListFooterComponent={<View style={{ height: 40 }} />}
        contentContainerStyle={s.listContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={tagConfig.accent} colors={[tagConfig.accent]} progressViewOffset={180} />}
        showsVerticalScrollIndicator={false}
        extraData={{ cartQtyMap, addingProductId, updatingProductId }}
        onScroll={Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], { useNativeDriver: false })}
        scrollEventThrottle={16}
      />

      {/* ── Success modal ─────────────────────────────────────────────── */}
      <Modal
        animationType="fade"
        transparent
        visible={successModalVisible}
        onRequestClose={() => setSuccessModalVisible(false)}
      >
        <TouchableWithoutFeedback onPress={() => setSuccessModalVisible(false)}>
          <View style={s.modalOverlay}>
            <TouchableWithoutFeedback onPress={() => {}}>
              <View style={s.successModal}>
                <Ionicons name="checkmark-circle" size={64} color={C.success} />
                <Text style={s.successTitle}>Added to Cart</Text>
                <Text style={s.successMessage}>
                  <Text style={{ fontWeight: '700' }}>{addedProductName}</Text>
                  {'\n'}has been added to your cart.
                </Text>

                <TouchableOpacity
                  style={s.viewCartBtn}
                  onPress={() => {
                    setSuccessModalVisible(false);
                    navigation.navigate('Cart');
                  }}
                  activeOpacity={0.85}
                >
                  <Text style={s.viewCartBtnText}>View Cart</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={s.continueBtn}
                  onPress={() => setSuccessModalVisible(false)}
                  activeOpacity={0.85}
                >
                  <Text style={s.continueBtnText}>Continue Shopping</Text>
                </TouchableOpacity>
              </View>
            </TouchableWithoutFeedback>
          </View>
        </TouchableWithoutFeedback>
      </Modal>
    </View>
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// STYLES
// ─────────────────────────────────────────────────────────────────────────────
const s = StyleSheet.create({
  root:    { flex: 1, backgroundColor: C.bg },
  centered:{ flex: 1, justifyContent: 'center', alignItems: 'center', padding: 40 },
  loadingText: { marginTop: 14, fontSize: 15, color: C.t3, fontWeight: '500' },

  heroHeader: { paddingBottom: 28, zIndex: 10 },
  heroHeaderBg: { width: '100%' },
  heroHeaderOverlay: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(10,24,51,0.5)' },
  heroHeaderInner: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingTop: 8, paddingBottom: 16 },
  heroCenter: { flex: 1, alignItems: 'center', gap: 8 },
  heroTitle: { fontSize: 22, fontWeight: '900', color: '#fff', letterSpacing: -0.4, textShadowColor: 'rgba(0,0,0,0.35)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 4 },
  heroSubtitle: { fontSize: 12, color: 'rgba(255,255,255,0.85)', fontWeight: '600' },
  headerCurve: { position: 'absolute', bottom: -18, left: 0, right: 0, height: 28, backgroundColor: C.bg, borderTopLeftRadius: 28, borderTopRightRadius: 28 },
  backBtn: { width: 42, height: 42, borderRadius: 21, backgroundColor: 'rgba(10,24,51,0.45)', justifyContent: 'center', alignItems: 'center' },

  errorBanner: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 12, padding: 12, marginHorizontal: 16, marginBottom: 12, borderWidth: 1 },
  errorText: { flex: 1, fontSize: 13 },
  retryLink:  { fontSize: 13, fontWeight: '700' },

  listContent:   { paddingTop: 20, paddingHorizontal: 16, paddingBottom: 40 },
  columnWrapper: { gap: 12, marginBottom: 12 },

  emptyWrap: { alignItems: 'center', paddingTop: 60, paddingHorizontal: 40 },
  emptyIconBg: { width: 100, height: 100, borderRadius: 30, justifyContent: 'center', alignItems: 'center', marginBottom: 20 },
  emptyTitle: { fontSize: 20, fontWeight: '800', color: C.t1, marginBottom: 8 },
  emptySub: { fontSize: 14, color: C.t3, textAlign: 'center', lineHeight: 21, marginBottom: 28 },
  browseBtn: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 24, paddingVertical: 14, borderRadius: 14, shadowColor: C.accent, shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.15, shadowRadius: 6, elevation: 4 },
  browseBtnText: { color: '#fff', fontSize: 14, fontWeight: '800' },

  // ── Success modal styles ────────────────────────────────────────────
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(10,24,51,0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  successModal: {
    backgroundColor: C.surface,
    borderRadius: 24,
    padding: 30,
    alignItems: 'center',
    width: '100%',
    maxWidth: 340,
  },
  successTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: C.brand,
    marginTop: 14,
    marginBottom: 8,
  },
  successMessage: {
    fontSize: 14,
    color: C.t2,
    textAlign: 'center',
    marginBottom: 24,
    lineHeight: 20,
  },
  viewCartBtn: {
    backgroundColor: C.brand,
    width: '100%',
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: 'center',
    marginBottom: 10,
  },
  viewCartBtnText: { color: '#fff', fontSize: 15, fontWeight: '700' },
  continueBtn: {
    width: '100%',
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: C.brandBorder,
  },
  continueBtnText: { color: C.brand, fontSize: 15, fontWeight: '600' },
});

export default TagProductsScreen;