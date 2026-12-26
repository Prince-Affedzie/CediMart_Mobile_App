// src/screens/main/FavoritesScreen.js
import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  RefreshControl,
  Dimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import Header from '../components/Header';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { removeFromFavorites } from '../apis/userActionsApi';
import ProductCard from '../components/ProductCard';

const { width } = Dimensions.get('window');
const COLUMN_COUNT = 2;
const ITEM_MARGIN = 8;
const ITEM_WIDTH = (width - ITEM_MARGIN * (COLUMN_COUNT + 1)) / COLUMN_COUNT;

// ─── Navy + Orange Brand Palette ────────────────────────────────────────────
const C = {
  bg:           '#FFFFFF',
  surface:      '#FFFFFF',
  elev:         '#F3F5F8',
  border:       '#E4E8EE',

  t1:           '#14213D',
  t2:           '#4B5A75',
  t3:           '#7D8797',

  brand:        '#0F2347',
  brandL:       '#1B3566',
  brandD:       '#0F2347',
  brandBg:      'rgba(15, 35, 71, 0.06)',
  brandBorder:  '#E4E8EE',

  accent:       '#EA580C',
  accentL:      '#F97316',
  accentBg:     '#FFF7ED',
  accentBorder: '#FED7AA',

  success:      '#059669',
  successBg:    '#ECFDF5',
  successBorder:'#A7F3D0',

  danger:       '#DC2626',
  dangerBg:     '#FEF2F2',
  dangerBorder: '#FECACA',

  white:        '#FFFFFF',
  black:        '#000000',
};

const FavoritesScreen = ({ navigation }) => {
  const { favoriteItems, loading, refreshCart, addToCart, updateQuantity, removeFromCart, cartItems } = useCart();
  const { isAuthenticated } = useAuth();
  const [refreshing, setRefreshing] = useState(false);
  const [removingItems, setRemovingItems] = useState({});
  const [addingProductId, setAddingProductId] = useState(null);
  const [updatingProductId, setUpdatingProductId] = useState(null);

  // Process favorite items to handle both structures
  const processFavoriteItems = (items) => {
    if (!items || !Array.isArray(items)) return [];

    return items.map(item => {
      // If item has a nested product object, use that
      if (item.product && typeof item.product === 'object') {
        return {
          _id: item._id,
          productId: item.product._id,
          name: item.product.name,
          price: item.product.price,
          image: item.product.image,
          unit: item.product.unit,
          category: item.product.category,
          description: item.product.description,
          countInStock: item.product.countInStock,
          slug: item.product.slug,
          isAvailable: item.product.isAvailable,
          // Pass through everything the shared ProductCard needs
          images: item.product.images,
          condition: item.product.condition,
          negotiable: item.product.negotiable,
          location: item.product.location,
          campus: item.product.campus,
          discountInfo: item.product.discountInfo,
          stock: item.product.stock,
          vendor: item.product.vendor,
        };
      }

      // If item is just an ID reference (has only _id), return a placeholder
      if (item._id && !item.name) {
        return {
          _id: item._id,
          productId: item._id,
          name: 'Product',
          price: 0,
          image: null,
          unit: 'piece',
          category: 'other',
          description: '',
          countInStock: 0,
          isPlaceholder: true,
        };
      }

      // Otherwise return the item as-is (already has product data)
      return {
        ...item,
        productId: item.productId || item._id,
      };
    }).filter(item => item !== null);
  };

  const processedFavorites = processFavoriteItems(favoriteItems);

  // Cart quantity map (same shape as TagProductsScreen)
  const cartQtyMap = useCallback(() => {
    const map = {};
    (cartItems || []).forEach(i => {
      const id = i.product?._id || i.productId || i.id;
      if (id) map[id] = i.quantity ?? 0;
    });
    return map;
  }, [cartItems])();

  // Load favorites on screen focus
  useEffect(() => {
    if (isAuthenticated) {
      refreshCart();
    }
  }, [isAuthenticated]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await refreshCart();
    setRefreshing(false);
  }, [refreshCart]);

  const handleRemoveFavorite = async (item) => {
    const productId = item.productId || item._id;

    Alert.alert(
      'Remove from Favorites',
      `Are you sure you want to remove "${item.name}" from your favorites?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: async () => {
            try {
              setRemovingItems(prev => ({ ...prev, [productId]: true }));

              const response = await removeFromFavorites(productId);

              if (response.success) {
                await refreshCart();
                Alert.alert(
                  'Removed',
                  `${item.name} has been removed from favorites`,
                  [{ text: 'OK' }]
                );
              } else {
                Alert.alert('Error', response.message || 'Failed to remove from favorites');
              }
            } catch (error) {
              console.error('Error removing favorite:', error);
              Alert.alert('Error', 'Failed to remove from favorites. Please try again.');
            } finally {
              setRemovingItems(prev => ({ ...prev, [productId]: false }));
            }
          }
        }
      ]
    );
  };

  const handleProductPress = (item) => {
    if (item.isPlaceholder) {
      Alert.alert(
        'Product Information Missing',
        'This product information is not fully loaded. Please try again later.'
      );
      return;
    }

    navigation.navigate('ProductDetail', {
      productId: item.productId,
      product: {
        _id: item.productId,
        id: item.productId,
        name: item.name,
        price: item.price,
        image: item.image,
        unit: item.unit,
        category: item.category,
        description: item.description,
        countInStock: item.countInStock,
        slug: item.slug,
        isAvailable: item.isAvailable,
      }
    });
  };

  // ── Add to cart from favorites ───────────────────────────────────────────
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
      const id = product.productId || product._id;
      setAddingProductId(id);
      await addToCart(id, 1);
    } catch (err) {
      console.error('Add to cart error:', err);
      Alert.alert('Could not add to cart', err?.message || 'Something went wrong.');
    } finally {
      setAddingProductId(null);
    }
  }, [isAuthenticated, addToCart, navigation]);

  // ── Qty stepper handler ─────────────────────────────────────────────────
  const handleQtyChange = useCallback(async (product, action) => {
    const productId = product.productId || product._id;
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

  // ── Render one favorite card ─────────────────────────────────────────────
  const renderProductItem = ({ item }) => {
    const productId = item.productId || item._id;
    const isRemoving = removingItems[productId];
    const isPlaceholder = item.isPlaceholder;

    // Placeholder cards (favorites that only have an ID) — keep a minimal
    // custom card so the user still sees something while data loads.
    if (isPlaceholder) {
      return (
        <View style={[styles.wrapper, { width: ITEM_WIDTH }]}>
          <View style={styles.placeholderCard}>
            <View style={styles.placeholderImage}>
              <Ionicons name="image-outline" size={34} color={C.t3} />
            </View>
            <View style={styles.placeholderBody}>
              <Text style={styles.placeholderTextStyle} numberOfLines={2}>
                Loading product…
              </Text>
            </View>
          </View>
        </View>
      );
    }

    return (
      <View style={[styles.wrapper, { width: ITEM_WIDTH }]}>
        <ProductCard
          product={item}
          onPress={handleProductPress}
          onAddToCart={handleAddToCart}
          onIncrease={(p) => handleQtyChange(p, 'increase')}
          onDecrease={(p) => handleQtyChange(p, 'decrease')}
          isAdding={addingProductId === productId}
          loading={updatingProductId === productId}
          isInCart={(cartQtyMap[productId] || 0) > 0}
          quantityInCart={cartQtyMap[productId] || 0}
          cardWidth={ITEM_WIDTH}
        />

        {/* Floating heart button — removes this item from favorites */}
        <TouchableOpacity
          style={styles.removeButton}
          onPress={() => handleRemoveFavorite(item)}
          disabled={isRemoving}
          hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
        >
          {isRemoving ? (
            <ActivityIndicator size="small" color={C.danger} />
          ) : (
            <Ionicons name="heart" size={18} color={C.danger} />
          )}
        </TouchableOpacity>
      </View>
    );
  };

  const renderEmptyState = () => {
    if (!isAuthenticated) {
      return (
        <View style={styles.emptyStateContainer}>
          <Ionicons name="heart-outline" size={80} color={C.border} />
          <Text style={styles.emptyStateTitle}>Login to View Favorites</Text>
          <Text style={styles.emptyStateText}>
            Please login to see and manage your favorite products
          </Text>
          <TouchableOpacity
            style={styles.loginButton}
            onPress={() => navigation.navigate('Login')}
          >
            <Text style={styles.loginButtonText}>Login</Text>
          </TouchableOpacity>
        </View>
      );
    }

    if (loading) {
      return null;
    }

    return (
      <View style={styles.emptyStateContainer}>
        <Ionicons name="heart-outline" size={80} color={C.border} />
        <Text style={styles.emptyStateTitle}>No Favorites Yet</Text>
        <Text style={styles.emptyStateText}>
          Tap the heart icon on any product to add it to your favorites
        </Text>
        <TouchableOpacity
          style={styles.browseButton}
          onPress={() => navigation.navigate('MainTabs', { screen: 'Products' })}
        >
          <Text style={styles.browseButtonText}>Browse Products</Text>
        </TouchableOpacity>
      </View>
    );
  };

  if (!isAuthenticated) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <Header
          title="My Favorites"
          showBack
          onBackPress={() => navigation.goBack()}
        />
        {renderEmptyState()}
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <Header
        title="My Favorites"
        showBack
        onBackPress={() => navigation.goBack()}
        rightComponent={
          processedFavorites.length > 0 && (
            <TouchableOpacity
              style={styles.headerAction}
              onPress={() => {
                const validItems = processedFavorites.filter(item => !item.isPlaceholder);
                if (validItems.length === 0) {
                  Alert.alert('No Items', 'There are no valid items to clear.');
                  return;
                }

                Alert.alert(
                  'Clear All Favorites',
                  `Are you sure you want to remove ${validItems.length} items from your favorites?`,
                  [
                    { text: 'Cancel', style: 'cancel' },
                    {
                      text: 'Clear All',
                      style: 'destructive',
                      onPress: async () => {
                        try {
                          Alert.alert('Info', 'Clear all functionality requires backend implementation');
                        } catch (error) {
                          Alert.alert('Error', 'Failed to clear favorites');
                        }
                      }
                    }
                  ]
                );
              }}
            >
              <Ionicons name="trash-outline" size={22} color={C.t2} />
            </TouchableOpacity>
          )
        }
      />

      {loading && !refreshing ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={C.accent} />
          <Text style={styles.loadingText}>Loading your favorites…</Text>
        </View>
      ) : (
        <FlatList
          data={processedFavorites}
          renderItem={renderProductItem}
          keyExtractor={(item) => (item.productId || item._id).toString()}
          numColumns={COLUMN_COUNT}
          columnWrapperStyle={styles.columnWrapper}
          contentContainerStyle={[
            styles.listContent,
            processedFavorites.length === 0 && styles.emptyListContent
          ]}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              colors={[C.accent]}
              tintColor={C.accent}
            />
          }
          ListEmptyComponent={renderEmptyState}
          ListHeaderComponent={
            processedFavorites.length > 0 ? (
              <View style={styles.statsContainer}>
                <Text style={styles.statsText}>
                  {processedFavorites.filter(item => !item.isPlaceholder).length}
                  {' '}{processedFavorites.filter(item => !item.isPlaceholder).length === 1 ? 'item' : 'items'} in favorites
                  {processedFavorites.some(item => item.isPlaceholder) &&
                    ` (${processedFavorites.filter(item => item.isPlaceholder).length} loading…)`}
                </Text>
              </View>
            ) : null
          }
        />
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: C.bg,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 12,
    fontSize: 15,
    color: C.t3,
    fontWeight: '500',
  },
  listContent: {
    padding: ITEM_MARGIN,
    paddingBottom: 100,
  },
  emptyListContent: {
    flex: 1,
    justifyContent: 'center',
  },
  columnWrapper: {
    justifyContent: 'space-between',
    marginBottom: ITEM_MARGIN,
  },

  // Wrapper around each ProductCard so the heart button can float over the
  // top-right corner of the image.
  wrapper: {
    position: 'relative',
  },
  removeButton: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.92)',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: C.black,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.18,
    shadowRadius: 4,
    elevation: 3,
    zIndex: 5,
  },

  // Placeholder card (favorites that only have an ID — no product data yet)
  placeholderCard: {
    backgroundColor: C.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: C.brandBorder,
    overflow: 'hidden',
  },
  placeholderImage: {
    height: 120,
    backgroundColor: C.elev,
    justifyContent: 'center',
    alignItems: 'center',
  },
  placeholderBody: {
    padding: 10,
    minHeight: 56,
    justifyContent: 'center',
  },
  placeholderTextStyle: {
    color: C.t3,
    fontStyle: 'italic',
    fontSize: 12,
  },

  // Empty states
  emptyStateContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 40,
  },
  emptyStateTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: C.brand,
    marginTop: 20,
    marginBottom: 10,
    textAlign: 'center',
  },
  emptyStateText: {
    fontSize: 14,
    color: C.t3,
    textAlign: 'center',
    marginBottom: 24,
    lineHeight: 21,
  },
  loginButton: {
    backgroundColor: C.brand,
    paddingHorizontal: 32,
    paddingVertical: 12,
    borderRadius: 12,
  },
  loginButtonText: {
    color: C.white,
    fontSize: 15,
    fontWeight: '700',
  },
  browseButton: {
    backgroundColor: C.accent,
    paddingHorizontal: 32,
    paddingVertical: 12,
    borderRadius: 12,
  },
  browseButtonText: {
    color: C.white,
    fontSize: 15,
    fontWeight: '700',
  },

  // Stats / header chrome
  statsContainer: {
    paddingHorizontal: ITEM_MARGIN,
    paddingVertical: 12,
    marginBottom: 8,
  },
  statsText: {
    fontSize: 13,
    color: C.t2,
    fontWeight: '600',
    lineHeight: 19,
  },
  headerAction: {
    padding: 8,
  },
});

export default FavoritesScreen;