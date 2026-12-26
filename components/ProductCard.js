// src/components/ProductCard.js
// Self-contained, universally reusable product card.
// Own styles + own ConditionBadge. No dependency on any screen's stylesheet.
import React from 'react';
import {
  View,
  Text,
  Image,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Dimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { CATEGORY_CONFIG, CONDITION_LABELS } from '../data/General';

const { width } = Dimensions.get('window');

// Grid math: productsGrid uses 16px horizontal padding + 10px gap between
// columns (matches home.js). Override with `cardWidth` prop if a screen's
// grid uses different spacing.
const DEFAULT_CARD_WIDTH = (width - 42) / 2;

// ─── Brand palette (Navy + Orange) ───────────────────────────────────────────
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

// ─── Condition Badge (exported so screens can reuse it) ──────────────────────
export const ConditionBadge = ({ condition }) => {
  const cfg = CONDITION_LABELS[condition] || { label: condition, color: C.t2, bg: C.elev };
  return (
    <View style={[styles.conditionBadge, { backgroundColor: cfg.bg }]}>
      <Text style={[styles.conditionBadgeText, { color: cfg.color }]}>{cfg.label}</Text>
    </View>
  );
};

// ─── Helpers ─────────────────────────────────────────────────────────────────
// Resolves a display string from the new `location: { city, area }` shape.
// Falls back gracefully if only one field is present, or if `location` is
// missing entirely (legacy products that still only have `campus`).
const resolveLocation = (product) => {
  const loc = product?.location;
  const city = loc?.city?.trim?.();
  const area = loc?.area?.trim?.();
  if (city && area) return { primary: `${city}`, secondary: area };
  if (city) return { primary: city, secondary: null };
  if (area) return { primary: area, secondary: null };
  // Legacy fallback so old products with `campus` still show something.
  if (product?.campus) return { primary: product.campus, secondary: null };
  return null;
};

// Resolves a display name for the vendor. Prefers `storeName`, falls back
// to `name`. Returns null if the vendor is missing or has neither field, so
// the caller can skip rendering the row entirely.
const resolveVendorName = (product) => {
  const v = product?.vendor;
  if (!v) return null;
  const store = v.storeName?.trim?.();
  const name = v.name?.trim?.();
  return store || name || null;
};

// ─── Product Card ────────────────────────────────────────────────────────────
const ProductCard = ({
  product,

  // Navigation / cart callbacks
  onPress,
  onAddToCart,
  onIncrease,
  onDecrease,

  // Cart state — either naming convention works
  isAdding = false,
  loading = false,
  isInCart = false,
  quantityInCart = 0,

  // Layout
  isGrid = true,          // reserved; card is grid-styled
  cardWidth,              // optional override of the default grid width
  compact = false,        // smaller image + tighter body for dense lists
}) => {
  const imageUri = product.images?.[0];
  const catCfg = CATEGORY_CONFIG[product.category] || CATEGORY_CONFIG.other;
  const location = resolveLocation(product);
  const vendorName = resolveVendorName(product);

  // Stock — supports both `stock` and `countInStock`.
  const stockValue = product.stock ?? product.countInStock;
  const isOutOfStock = typeof stockValue === 'number' && stockValue <= 0;
  const isLowStock = !isOutOfStock && typeof stockValue === 'number' && stockValue <= 10;

  // Discount — same logic as HomeScreen's inline card.
  const discountInfo = product.discountInfo;
  const hasActiveDiscount = discountInfo?.isOnSale &&
    (!discountInfo.discountStartDate || new Date(discountInfo.discountStartDate) <= Date.now()) &&
    (!discountInfo.discountEndDate || new Date(discountInfo.discountEndDate) >= Date.now());

  const currentPrice = Number(product.price);
  const originalPrice = discountInfo?.originalPrice;
  const discountPercentage = hasActiveDiscount
    ? (discountInfo?.discountPercentage ??
        (originalPrice ? Math.round(((originalPrice - currentPrice) / originalPrice) * 100) : 0))
    : 0;

  const showSpinner = isAdding || loading;
  const qty = quantityInCart || 0;
  const inCart = isInCart || qty > 0;
  const widthStyle = cardWidth ? { width: cardWidth } : null;

  // ── Cart handlers ──────────────────────────────────────────────────────
  const handleAdd = () => {
    if (onAddToCart) onAddToCart(product);
    else if (onIncrease) onIncrease(product);
  };
  const handleIncrease = () => {
    if (onIncrease) onIncrease(product);
    else if (onAddToCart) onAddToCart(product);
  };
  const handleDecrease = () => {
    if (onDecrease) onDecrease(product);
  };

  return (
    <TouchableOpacity
      style={[styles.productCard, widthStyle]}
      onPress={() => onPress?.(product)}
      activeOpacity={0.85}
      disabled={isOutOfStock}
    >
      {/* ── Image wrapper ─────────────────────────────────────────────── */}
      <View style={[styles.productImgWrap, compact && styles.productImgWrapCompact]}>
        {imageUri ? (
          <Image source={{ uri: imageUri }} style={styles.productImg} resizeMode="cover" />
        ) : (
          <View style={[styles.productImgPlaceholder, { backgroundColor: catCfg.color }]}>
            <Text style={{ fontSize: compact ? 24 : 30 }}>{catCfg.icon}</Text>
          </View>
        )}

        {isOutOfStock && (
          <View style={styles.oosOverlay}>
            <Text style={styles.oosOverlayText}>Out of Stock</Text>
          </View>
        )}

        {hasActiveDiscount && !isOutOfStock && (
          <View style={styles.discountBadge}>
            <Text style={styles.discountBadgeText}>-{discountPercentage}%</Text>
          </View>
        )}

        {product.condition && !hasActiveDiscount && (
          <View style={styles.conditionTopLeft}>
            <ConditionBadge condition={product.condition} />
          </View>
        )}
        {product.condition && hasActiveDiscount && (
          <View style={styles.conditionTopRight}>
            <ConditionBadge condition={product.condition} />
          </View>
        )}

        {product.negotiable && !product.condition && (
          <View style={styles.negotiableTag}>
            <Text style={styles.negotiableTagText}>Negotiable</Text>
          </View>
        )}

        {isLowStock && (
          <View style={styles.lowStockBadge}>
            <Text style={styles.lowStockBadgeText}>Only {stockValue} left</Text>
          </View>
        )}
      </View>

      {/* ── Body ──────────────────────────────────────────────────────── */}
      <View style={[styles.productBody, compact && styles.productBodyCompact]}>
        <Text style={styles.productName} numberOfLines={2}>{product.name}</Text>

        {/* Location — city / area */}
        {location && (
          <View style={styles.locationRow}>
            <Ionicons name="location-outline" size={11} color={C.brand} />
            <Text style={styles.locationPrimary} numberOfLines={1}>
              {location.primary}
            </Text>
            {location.secondary ? (
              <Text style={styles.locationSecondary} numberOfLines={1}>
                · {location.secondary}
              </Text>
            ) : null}
          </View>
        )}

        <View style={styles.productFooter}>
          {hasActiveDiscount ? (
            <View style={styles.productPriceStack}>
              <View style={styles.productPriceRow}>
                <Text style={styles.productPrice}>GH₵ {currentPrice.toFixed(2)}</Text>
                <View style={styles.productDiscountPill}>
                  <Text style={styles.productDiscountPillText}>-{discountPercentage}%</Text>
                </View>
              </View>
              {originalPrice && (
                <Text style={styles.productOriginalPrice}>GH₵ {originalPrice.toFixed(2)}</Text>
              )}
            </View>
          ) : (
            <View>
              <Text style={styles.productPrice}>GH₵ {currentPrice.toFixed(2)}</Text>
            </View>
          )}

          {inCart && qty > 0 ? (
            <View style={styles.qtyPill}>
              <TouchableOpacity
                style={styles.qtyBtn}
                onPress={handleDecrease}
                disabled={showSpinner || !onDecrease}
              >
                <Ionicons name="remove" size={13} color={C.brand} />
              </TouchableOpacity>
              <Text style={styles.qtyNum}>{qty}</Text>
              <TouchableOpacity
                style={styles.qtyBtn}
                onPress={handleIncrease}
                disabled={showSpinner || isOutOfStock}
              >
                <Ionicons name="add" size={13} color={C.brand} />
              </TouchableOpacity>
            </View>
          ) : (
            <TouchableOpacity
              style={[styles.addBtn, inCart && styles.addBtnActive, isOutOfStock && styles.addBtnDisabled]}
              onPress={handleAdd}
              disabled={showSpinner || isOutOfStock}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              {showSpinner ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <Ionicons
                  name={isOutOfStock ? 'close' : (inCart ? 'checkmark' : 'add')}
                  size={16}
                  color="#fff"
                />
              )}
            </TouchableOpacity>
          )}
          
        </View>
        {/* Vendor (store) name — shown only when the product has a vendor */}
        {vendorName && (
          <View style={styles.vendorRow}>
            <Ionicons name="storefront-outline" size={11} color={C.t2} />
            <Text style={styles.vendorName} numberOfLines={1}>{vendorName}</Text>
          </View>
        )}
      </View>
    </TouchableOpacity>
  );
};

// ─── Styles ──────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  productCard: {
    width: DEFAULT_CARD_WIDTH,
    backgroundColor: C.surface,
    borderRadius: 14,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: C.brandBorder,
    shadowColor: C.black,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 5,
    elevation: 2,
  },

  // ── Image ────────────────────────────────────────────────────────────
  productImgWrap: {
    position: 'relative',
    height: 120,
    backgroundColor: C.elev,
  },
  productImgWrapCompact: { height: 96 },
  productImg: { width: '100%', height: '100%' },
  productImgPlaceholder: {
    width: '100%',
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
  },

  // ── Overlays ─────────────────────────────────────────────────────────
  oosOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  oosOverlayText: {
    color: C.white,
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.3,
  },

  discountBadge: {
    position: 'absolute',
    top: 8,
    left: 8,
    backgroundColor: C.danger,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 5,
    zIndex: 3,
  },
  discountBadgeText: {
    color: C.white,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.3,
  },

  conditionTopLeft: {
    position: 'absolute',
    top: 6,
    left: 6,
    zIndex: 3,
  },
  conditionTopRight: {
    position: 'absolute',
    top: 8,
    right: 8,
    zIndex: 3,
  },

  negotiableTag: {
    position: 'absolute',
    top: 6,
    right: 6,
    backgroundColor: C.accent,
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  negotiableTagText: {
    color: C.white,
    fontSize: 9,
    fontWeight: '700',
  },

  lowStockBadge: {
    position: 'absolute',
    bottom: 6,
    left: 6,
    backgroundColor: C.accent,
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  lowStockBadgeText: {
    color: C.white,
    fontSize: 9,
    fontWeight: '700',
  },

  conditionBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
    alignSelf: 'flex-start',
  },
  conditionBadgeText: {
    fontSize: 9,
    fontWeight: '700',
  },

  // ── Body ─────────────────────────────────────────────────────────────
  productBody: {
    padding: 10,
  },
  productBodyCompact: { padding: 8 },
  productName: {
    fontSize: 13,
    fontWeight: '600',
    color: C.t1,
    marginBottom: 4,
    lineHeight: 17,
  },

  // ── Vendor row (store name) ──────────────────────────────────────────
  vendorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    marginBottom: 5,
    maxWidth: '100%',
  },
  vendorName: {
    fontSize: 10.5,
    fontWeight: '600',
    color: C.t2,
    flexShrink: 1,
  },

  // ── Location row (city / area) ───────────────────────────────────────
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: C.brandBg,
    alignSelf: 'flex-start',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 8,
    marginBottom: 8,
    maxWidth: '100%',
  },
  locationPrimary: {
    fontSize: 10,
    fontWeight: '700',
    color: C.brand,
    flexShrink: 1,
  },
  locationSecondary: {
    fontSize: 10,
    fontWeight: '500',
    color: C.t2,
    flexShrink: 1,
  },

  productFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },

  // ── Price ────────────────────────────────────────────────────────────
  productPriceStack: { gap: 2 },
  productPriceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  productPrice: {
    fontSize: 14,
    fontWeight: '800',
    color: C.accent,
  },
  productOriginalPrice: {
    fontSize: 10.5,
    color: C.t3,
    fontWeight: '600',
    textDecorationLine: 'line-through',
  },
  productDiscountPill: {
    backgroundColor: C.dangerBg,
    paddingHorizontal: 5,
    paddingVertical: 1.5,
    borderRadius: 3,
    borderWidth: 1,
    borderColor: C.dangerBorder,
  },
  productDiscountPillText: {
    fontSize: 8.5,
    fontWeight: '800',
    color: C.danger,
  },

  // ── Add button ───────────────────────────────────────────────────────
  addBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: C.accent,
    justifyContent: 'center',
    alignItems: 'center',
  },
  addBtnActive: { backgroundColor: C.brandD },
  addBtnDisabled: { backgroundColor: C.t3 },

  // ── Quantity stepper ─────────────────────────────────────────────────
  qtyPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: C.brandBg,
    borderRadius: 20,
    paddingHorizontal: 3,
    paddingVertical: 3,
    borderWidth: 1.5,
    borderColor: C.brandBorder,
    gap: 2,
  },
  qtyBtn: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: C.white,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: C.brandBorder,
  },
  qtyNum: {
    fontSize: 12,
    fontWeight: '800',
    color: C.brand,
    minWidth: 20,
    textAlign: 'center',
  },
});

export default ProductCard;