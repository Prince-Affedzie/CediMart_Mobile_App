// src/vendorscreens/UpdateProductScreen.js
import React, { useState, useRef, useEffect, useMemo } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, StyleSheet,
  Alert, Image, TextInput, KeyboardAvoidingView, Platform,
  ActivityIndicator, Dimensions, Modal, FlatList, Pressable, Animated,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { launchImageLibrary, launchCamera } from 'react-native-image-picker';
import { getProductById, updateProduct, deleteProduct } from '../apis/vendorApi';
import Toast from 'react-native-toast-message';
import {
  CONDITION_OPTIONS, SUBCATEGORIES_MAP, VALID_CATEGORIES,
  CAMPUS_OPTIONS, AVAILABLE_TAGS,
  CITY_OPTIONS, getSuburbs,
} from '../data/General';
import { formatDisplayName, DropdownSelector, ComboLocationPicker } from '../components/vendor/AddProduct';

const { width, height } = Dimensions.get('window');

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

  info:         '#0284C7',
  infoBg:       '#F0F9FF',
  infoBorder:   '#BAE6FD',

  purple:       '#8E24AA',
  purpleBg:     '#F3E8FF',

  white:        '#FFFFFF',
  black:        '#000000',
};

//  Safe, non-mutating compare for tag arrays.
const tagsEqual = (a = [], b = []) =>
  JSON.stringify([...a].sort()) === JSON.stringify([...b].sort());

//  Same idea for specifications: order shouldn't matter, only the
//  key/value pairs.
const specsEqual = (a = [], b = []) => {
  const norm = (arr) =>
    [...arr]
      .filter((s) => s.key?.trim() || s.value?.trim())
      .map((s) => ({ key: s.key.trim(), value: String(s.value).trim() }))
      .sort((x, y) => x.key.localeCompare(y.key));
  return JSON.stringify(norm(a)) === JSON.stringify(norm(b));
};

// ─── FloatingInput ───────────────────────────────────────────────────────────
const FloatingInput = ({ label, icon, value, onChangeText, placeholder, keyboardType, multiline, required }) => {
  const [focused, setFocused] = useState(false);
  return (
    <View style={[styles.floatWrap, focused && styles.floatWrapFocused, multiline && styles.floatWrapMulti]}>
      <View style={styles.floatHeader}>
        <Ionicons name={icon} size={14} color={focused ? C.brand : C.t3} />
        <Text style={[styles.floatLabel, focused && styles.floatLabelFocused]}>{label}{required ? ' *' : ''}</Text>
      </View>
      <TextInput
        style={[styles.floatInput, multiline && styles.floatInputMulti]}
        placeholder={placeholder}
        placeholderTextColor={C.t3}
        value={value}
        onChangeText={onChangeText}
        keyboardType={keyboardType || 'default'}
        multiline={multiline}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        textAlignVertical={multiline ? 'top' : 'center'}
      />
    </View>
  );
};

const SectionCard = ({ title, accent = C.brand, children, changed }) => (
  <View style={styles.card}>
    <View style={[styles.cardAccent, { backgroundColor: accent }]} />
    <View style={styles.cardInner}>
      <View style={styles.cardHeader}>
        <Text style={styles.cardTitle}>{title}</Text>
        {changed && <View style={styles.changedBadge}><Text style={styles.changedBadgeText}>Edited</Text></View>}
      </View>
      {children}
    </View>
  </View>
);

// ─── Main Component ─────────────────────────────────────────────────────────
const UpdateProductScreen = ({ route, navigation }) => {
  const { productId } = route.params;

  const [fetching, setFetching] = useState(true);
  const [fetchError, setFetchError] = useState(null);
  const [originalProduct, setOriginalProduct] = useState(null);

  const [name, setName] = useState('');
  const [category, setCategory] = useState('');
  const [subcategory, setSubcategory] = useState('');
  const [brand, setBrand] = useState('');
  const [price, setPrice] = useState('');
  const [negotiable, setNegotiable] = useState(false);
  const [condition, setCondition] = useState('good');
  const [description, setDescription] = useState('');
  const [campus, setCampus] = useState('');
  const [city, setCity] = useState('');
  const [area, setArea] = useState('');
  const [selectedTags, setSelectedTags] = useState([]);
  const [countInStock, setCountInStock] = useState('1');
  const [isAvailable, setIsAvailable] = useState(true);
  const [existingImages, setExistingImages] = useState([]);
  const [newImages, setNewImages] = useState([]);
  const [removedImageUrls, setRemovedImageUrls] = useState([]);
  const [loading, setLoading] = useState(false);

  // Discount fields
  const [hasDiscount, setHasDiscount] = useState(false);
  const [originalPrice, setOriginalPrice] = useState('');
  const [discountPercent, setDiscountPercent] = useState('');
  const [discountStartDate, setDiscountStartDate] = useState('');
  const [discountEndDate, setDiscountEndDate] = useState('');

  // Specifications fields
  const [specifications, setSpecifications] = useState([{ key: '', value: '' }]);

  const subcategoryOptions = useMemo(() => SUBCATEGORIES_MAP[category] || [], [category]);
  const cityOptions = useMemo(
    () => CITY_OPTIONS.map((c) => ({ key: c.id, label: c.label })),
    []
  );
  const suburbOptions = useMemo(
    () => getSuburbs(city).map((s) => ({ key: s, label: s })),
    [city]
  );

  useEffect(() => { fetchProduct(); }, [productId]);

  const fetchProduct = async () => {
    setFetching(true); setFetchError(null);
    try {
      const response = await getProductById(productId);
      const product = response?.data?.data?.product || response?.data?.data || response?.data;
      if (!product) throw new Error('Product not found');
      setOriginalProduct(product);
      setName(product.name || '');
      setCategory(product.category || '');
      setSubcategory(product.subcategory || '');
      setBrand(product.brand || '');
      setPrice(product.price?.toString() || '');
      setNegotiable(product.negotiable || false);
      setCondition(product.condition || 'good');
      setDescription(product.description || '');
      setCampus(product.campus || '');
      setCity(product.location?.city || '');
      setArea(product.location?.area || '');
      setSelectedTags(product.tags || []);
      setCountInStock(product.countInStock?.toString() || '1');
      setIsAvailable(product.isAvailable !== undefined ? product.isAvailable : true);
      setExistingImages(product.images || []);

      if (product.discountInfo) {
        setHasDiscount(product.discountInfo.isOnSale || !!product.discountInfo.originalPrice || !!product.discountInfo.discountPercentage);
        setOriginalPrice(product.discountInfo.originalPrice?.toString() || '');
        setDiscountPercent(product.discountInfo.discountPercentage?.toString() || '');
        setDiscountStartDate(product.discountInfo.discountStartDate ? product.discountInfo.discountStartDate.slice(0, 10) : '');
        setDiscountEndDate(product.discountInfo.discountEndDate ? product.discountInfo.discountEndDate.slice(0, 10) : '');
      }

      if (product.specifications) {
        const specs = product.specifications;
        if (typeof specs === 'object' && !Array.isArray(specs)) {
          const specsArray = Object.entries(specs).map(([key, value]) => ({ key, value: String(value) }));
          setSpecifications(specsArray.length > 0 ? specsArray : [{ key: '', value: '' }]);
        } else if (Array.isArray(specs)) {
          setSpecifications(specs.length > 0 ? specs : [{ key: '', value: '' }]);
        }
      }
    } catch (error) {
      setFetchError(error?.response?.data?.message || error?.message || 'Failed to load product');
      Alert.alert('error', error?.response?.data?.message || error?.message);
    } finally { setFetching(false); }
  };

  const handleCategoryChange = (cat) => { setCategory(cat); setSubcategory(''); };

  const addSpecField = () => setSpecifications(prev => [...prev, { key: '', value: '' }]);
  const removeSpecField = (index) => { if (specifications.length <= 1) return; setSpecifications(prev => prev.filter((_, i) => i !== index)); };
  const updateSpecField = (index, field, value) => { setSpecifications(prev => prev.map((spec, i) => i === index ? { ...spec, [field]: value } : spec)); };

  const getOriginalSpecsArray = () => {
    if (!originalProduct?.specifications) return [];
    const specs = originalProduct.specifications;
    if (typeof specs === 'object' && !Array.isArray(specs)) return Object.entries(specs).map(([key, value]) => ({ key, value: String(value) }));
    if (Array.isArray(specs)) return specs;
    return [];
  };

  const hasChanges = originalProduct && (
    name !== (originalProduct.name || '') || category !== (originalProduct.category || '') ||
    subcategory !== (originalProduct.subcategory || '') || brand !== (originalProduct.brand || '') ||
    price !== (originalProduct.price?.toString() || '') || negotiable !== (originalProduct.negotiable || false) ||
    condition !== (originalProduct.condition || 'good') || description !== (originalProduct.description || '') ||
    campus !== (originalProduct.campus || '') || city !== (originalProduct.location?.city || '') ||
    area !== (originalProduct.location?.area || '') ||
    !tagsEqual(selectedTags, originalProduct.tags || []) ||
    countInStock !== (originalProduct.countInStock?.toString() || '1') ||
    isAvailable !== (originalProduct.isAvailable !== undefined ? originalProduct.isAvailable : true) ||
    newImages.length > 0 || removedImageUrls.length > 0 ||
    originalPrice !== (originalProduct.discountInfo?.originalPrice?.toString() || '') ||
    discountPercent !== (originalProduct.discountInfo?.discountPercentage?.toString() || '') ||
    discountStartDate !== (originalProduct.discountInfo?.discountStartDate?.slice(0, 10) || '') ||
    discountEndDate !== (originalProduct.discountInfo?.discountEndDate?.slice(0, 10) || '') ||
    hasDiscount !== (originalProduct.discountInfo?.isOnSale || !!originalProduct.discountInfo?.originalPrice || !!originalProduct.discountInfo?.discountPercentage) ||
    !specsEqual(specifications, getOriginalSpecsArray())
  );

  const pickNewImages = () => {
    const remainingSlots = 10 - (existingImages.length + newImages.length);
    if (remainingSlots <= 0) { Toast.show({ type: 'info', text1: 'Limit reached', text2: 'Maximum 10 photos allowed' }); return; }
    Alert.alert('Add Photos', 'Choose a source', [
      { text: '📷  Camera', onPress: () => { launchCamera({ mediaType: 'photo', quality: 0.85, maxWidth: 1200, maxHeight: 1200 }, (response) => { if (!response.didCancel && response.assets?.length > 0) { const asset = response.assets[0]; setNewImages(prev => [...prev, { uri: asset.uri, type: asset.type || 'image/jpeg', name: asset.fileName || `product_${Date.now()}.jpg` }]); } }); } },
      { text: '🖼️  Photo Library', onPress: () => { launchImageLibrary({ mediaType: 'photo', quality: 0.85, maxWidth: 1200, maxHeight: 1200, selectionLimit: remainingSlots }, (response) => { if (!response.didCancel && response.assets?.length > 0) { const imgs = response.assets.map(asset => ({ uri: asset.uri, type: asset.type || 'image/jpeg', name: asset.fileName || `product_${Date.now()}_${Math.random().toString(36).substr(2, 5)}.jpg` })); setNewImages(prev => [...prev, ...imgs].slice(0, remainingSlots + prev.length)); } }); } },
      { text: 'Cancel', style: 'cancel' },
    ]);
  };

  const removeExistingImage = (url) => {
    if (existingImages.length + newImages.length - removedImageUrls.length <= 1) { Toast.show({ type: 'info', text1: 'Cannot remove', text2: 'At least one image is required' }); return; }
    setRemovedImageUrls(prev => [...prev, url]);
    setExistingImages(prev => prev.filter(img => img !== url));
  };

  const removeNewImage = (index) => setNewImages(prev => prev.filter((_, i) => i !== index));
  const toggleTag = (tag) => setSelectedTags(prev => prev.includes(tag) ? prev.filter(t => t !== tag) : [...prev, tag]);

  const handleUpdate = async () => {
    if (!name.trim()) return Alert.alert('Missing Info', 'Product name is required');
    if (!category) return Alert.alert('Missing Info', 'Please select a category');
    if (!price || isNaN(parseFloat(price)) || parseFloat(price) < 0) return Alert.alert('Missing Info', 'Please enter a valid price');
    const totalImages = existingImages.length + newImages.length;
    if (totalImages === 0) return Alert.alert('Missing Info', 'At least one product image is required');

    if (hasDiscount) {
      if (originalPrice && (isNaN(parseFloat(originalPrice)) || parseFloat(originalPrice) <= 0)) return Alert.alert('Invalid', 'Original price must be a valid positive number');
      if (discountPercent && (isNaN(parseFloat(discountPercent)) || parseFloat(discountPercent) < 0 || parseFloat(discountPercent) > 100)) return Alert.alert('Invalid', 'Discount percentage must be between 0 and 100');
    }

    setLoading(true);
    try {
      const formData = new FormData();
      formData.append('name', name.trim());
      formData.append('category', category);
      if (subcategory) formData.append('subcategory', subcategory);
      formData.append('brand', brand.trim() || '');
      formData.append('price', parseFloat(price));
      formData.append('negotiable', negotiable.toString());
      formData.append('condition', condition);
      formData.append('description', description.trim() || '');
      formData.append('campus', campus || '');
      if (city.trim()) formData.append('location[city]', city.trim());
      if (area.trim()) formData.append('location[area]', area.trim());
      formData.append('countInStock', parseInt(countInStock) || 1);
      formData.append('isAvailable', isAvailable.toString());
      selectedTags.forEach(tag => formData.append('tags[]', tag));
      if (removedImageUrls.length > 0) removedImageUrls.forEach(url => formData.append('removedImages[]', url));
      newImages.forEach((img) => { formData.append('productImages', { uri: Platform.OS === 'ios' ? img.uri.replace('file://', '') : img.uri, type: img.type, name: img.name }); });

      if (hasDiscount) {
        if (originalPrice) formData.append('originalPrice', parseFloat(originalPrice));
        if (discountPercent) formData.append('discountPercentage', parseFloat(discountPercent));
        if (discountStartDate) formData.append('discountStartDate', discountStartDate);
        if (discountEndDate) formData.append('discountEndDate', discountEndDate);
        formData.append('isOnSale', 'true');
      } else {
        formData.append('discountInfo', JSON.stringify({}));
      }

      const filledSpecs = specifications.filter(s => s.key.trim() && s.value.trim());
      if (filledSpecs.length > 0) {
        const specsObj = {};
        filledSpecs.forEach(s => { specsObj[s.key.trim()] = s.value.trim(); });
        formData.append('specifications', JSON.stringify(specsObj));
      }

      const response = await updateProduct(productId, formData, { headers: { 'Content-Type': 'multipart/form-data' } });
      if (response.success || response.status === 200 || response?.data?.success) {
        Alert.alert('success', `${name} has been updated.`);
        navigation.goBack();
      }
    } catch (error) {
      Alert.alert('error', error?.response?.data?.message || error?.message || 'Something went wrong.');
    } finally { setLoading(false); }
  };

  const handleDelete = () => {
    Alert.alert('Delete Listing', 'Are you sure? This cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: async () => {
        setLoading(true);
        try { await deleteProduct(productId); Toast.show({ type: 'success', text1: 'Deleted', text2: 'Listing removed.' }); navigation.goBack(); }
        catch (error) { Toast.show({ type: 'error', text1: 'Error', text2: error?.response?.data?.message || 'Failed to delete' }); }
        finally { setLoading(false); }
      }},
    ]);
  };

  if (fetching) return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={22} color={C.t1} />
        </TouchableOpacity>
        <View style={styles.headerCenter}><Text style={styles.headerTitle}>Edit Listing</Text></View>
        <View style={{ width: 36 }} />
      </View>
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={C.brand} />
        <Text style={styles.loadingText}>Loading product...</Text>
      </View>
    </SafeAreaView>
  );

  if (fetchError) return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={22} color={C.t1} />
        </TouchableOpacity>
        <View style={styles.headerCenter}><Text style={styles.headerTitle}>Edit Listing</Text></View>
        <View style={{ width: 36 }} />
      </View>
      <View style={styles.loadingContainer}>
        <Ionicons name="alert-circle-outline" size={48} color={C.danger} />
        <Text style={styles.errorText}>{fetchError}</Text>
        <TouchableOpacity style={styles.retryBtn} onPress={fetchProduct}>
          <Text style={styles.retryBtnText}>Retry</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
            <Ionicons name="arrow-back" size={22} color={C.t1} />
          </TouchableOpacity>
          <View style={styles.headerCenter}>
            <Text style={styles.headerTitle}>Edit Listing</Text>
            <Text style={styles.headerSub} numberOfLines={1}>{name || 'Untitled'}</Text>
          </View>
          <TouchableOpacity onPress={handleDelete} style={styles.deleteBtn}>
            <Ionicons name="trash-outline" size={20} color={C.danger} />
          </TouchableOpacity>
        </View>

        <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="always" showsVerticalScrollIndicator={false}>
          <SectionCard title="Product Photos" accent={C.brandD} changed={newImages.length > 0 || removedImageUrls.length > 0}>
            <Text style={styles.sectionHint}>{existingImages.length + newImages.length}/10 photos · First image is the cover</Text>
            <View style={styles.imageGrid}>
              {existingImages.map((url, i) => (
                <View key={`existing-${i}`} style={styles.imageThumbWrap}>
                  <Image source={{ uri: url }} style={styles.imageThumb} resizeMode="cover" />
                  <TouchableOpacity style={styles.imageRemoveBtn} onPress={() => removeExistingImage(url)}>
                    <Ionicons name="close-circle" size={22} color={C.danger} />
                  </TouchableOpacity>
                  {i === 0 && <View style={styles.coverBadge}><Text style={styles.coverBadgeText}>Cover</Text></View>}
                </View>
              ))}
              {newImages.map((img, i) => (
                <View key={`new-${i}`} style={styles.imageThumbWrap}>
                  <Image source={{ uri: img.uri }} style={styles.imageThumb} resizeMode="cover" />
                  <TouchableOpacity style={styles.imageRemoveBtn} onPress={() => removeNewImage(i)}>
                    <Ionicons name="close-circle" size={22} color={C.danger} />
                  </TouchableOpacity>
                  <View style={[styles.coverBadge, { backgroundColor: 'rgba(15,35,71,0.8)' }]}><Text style={styles.coverBadgeText}>New</Text></View>
                </View>
              ))}
              {existingImages.length + newImages.length < 10 && (
                <TouchableOpacity style={styles.imageAddBtn} onPress={pickNewImages} activeOpacity={0.8}>
                  <Ionicons name="add" size={32} color={C.brand} />
                  <Text style={styles.imageAddText}>Add</Text>
                </TouchableOpacity>
              )}
            </View>
            {removedImageUrls.length > 0 && (
              <View style={styles.removedImagesBar}>
                <Ionicons name="information-circle-outline" size={16} color={C.accent} />
                <Text style={styles.removedImagesText}>{removedImageUrls.length} image(s) will be removed on save</Text>
              </View>
            )}
          </SectionCard>

          <SectionCard
            title="Item Details"
            accent={C.brand}
            changed={
              name !== (originalProduct?.name || '') ||
              category !== (originalProduct?.category || '') ||
              subcategory !== (originalProduct?.subcategory || '') ||
              brand !== (originalProduct?.brand || '') ||
              condition !== (originalProduct?.condition || 'good')
            }
          >
            <FloatingInput label="Product Name" icon="pricetag-outline" placeholder="e.g. iPhone 13 Pro Max 256GB" value={name} onChangeText={setName} required />
            <DropdownSelector
              label="Category"
              placeholder="Select category"
              items={VALID_CATEGORIES}
              selectedValue={category}
              onSelect={handleCategoryChange}
              required
              style={{ marginBottom: 14 }}
            />
            <DropdownSelector
              label="Subcategory (optional)"
              placeholder="Select subcategory"
              items={subcategoryOptions}
              selectedValue={subcategory}
              onSelect={setSubcategory}
              style={{ marginBottom: 14 }}
              disabled={!category || subcategoryOptions.length === 0}
            />
            <FloatingInput label="Brand (optional)" icon="bookmark-outline" placeholder="e.g. Apple, Samsung, Nike" value={brand} onChangeText={setBrand} />
            <DropdownSelector label="Condition" placeholder="Select condition" items={CONDITION_OPTIONS} selectedValue={condition} onSelect={setCondition} required style={{ marginBottom: 4 }} />
          </SectionCard>

          <SectionCard
            title="Pricing & Availability"
            accent={C.brand}
            changed={
              price !== (originalProduct?.price?.toString() || '') ||
              negotiable !== (originalProduct?.negotiable || false) ||
              countInStock !== (originalProduct?.countInStock?.toString() || '1') ||
              isAvailable !== (originalProduct?.isAvailable !== undefined ? originalProduct.isAvailable : true) ||
              originalPrice !== (originalProduct?.discountInfo?.originalPrice?.toString() || '') ||
              discountPercent !== (originalProduct?.discountInfo?.discountPercentage?.toString() || '')
            }
          >
            <Text style={styles.quickLabel}>Price (GH₵) <Text style={styles.required}>*</Text></Text>
            <View style={styles.priceInputFull}>
              <View style={styles.currencyTag}><Text style={styles.currencyText}>GH₵</Text></View>
              <TextInput style={styles.priceInputField} placeholder="0.00" placeholderTextColor={C.t3} keyboardType="decimal-pad" value={price} onChangeText={setPrice} />
            </View>
            <TouchableOpacity style={[styles.negotiableBtn, negotiable && styles.negotiableBtnActive]} onPress={() => setNegotiable(!negotiable)}>
              <Ionicons name={negotiable ? 'pricetag' : 'pricetag-outline'} size={18} color={negotiable ? '#fff' : C.brand} />
              <Text style={[styles.negotiableText, negotiable && styles.negotiableTextActive]}>Price is negotiable</Text>
            </TouchableOpacity>
            <Text style={styles.quickLabel}>Quantity Available</Text>
            <TextInput style={styles.simpleInput} placeholder="1" placeholderTextColor={C.t3} keyboardType="numeric" value={countInStock} onChangeText={setCountInStock} />
            <Text style={styles.quickLabel}>Status</Text>
            <View style={styles.availRow}>
              <TouchableOpacity style={[styles.availOption, isAvailable && styles.availOptionActive]} onPress={() => setIsAvailable(true)}>
                <View style={[styles.availDot, { backgroundColor: C.success }]} />
                <Text style={[styles.availText, isAvailable && styles.availTextActive]}>Available</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.availOption, !isAvailable && styles.availOptionInactive]} onPress={() => setIsAvailable(false)}>
                <View style={[styles.availDot, { backgroundColor: C.danger }]} />
                <Text style={[styles.availText, !isAvailable && styles.availTextInactive]}>Sold Out</Text>
              </TouchableOpacity>
            </View>

            <View style={{ marginTop: 8 }}>
              <TouchableOpacity style={[styles.discountToggle, hasDiscount && styles.discountToggleActive]} onPress={() => setHasDiscount(!hasDiscount)}>
                <Ionicons name="pricetag" size={18} color={hasDiscount ? '#fff' : C.accent} />
                <Text style={[styles.discountToggleText, hasDiscount && styles.discountToggleTextActive]}>
                  {hasDiscount ? 'Discount applied' : 'Add discount (optional)'}
                </Text>
                <Ionicons name={hasDiscount ? 'checkmark-circle' : 'add-circle-outline'} size={20} color={hasDiscount ? '#fff' : C.accent} />
              </TouchableOpacity>
              {hasDiscount && (
                <View style={styles.discountFields}>
                  <FloatingInput label="Original Price (GH₵)" icon="pricetag-outline" placeholder="e.g. 1500.00" value={originalPrice} onChangeText={setOriginalPrice} keyboardType="decimal-pad" />
                  <FloatingInput label="Discount Percentage (%)" icon="trending-down-outline" placeholder="e.g. 20" value={discountPercent} onChangeText={setDiscountPercent} keyboardType="numeric" />
                  <View style={styles.dateRow}>
                    <View style={{ flex: 1, marginRight: 8 }}>
                      <Text style={styles.quickLabel}>Start Date</Text>
                      <TextInput style={styles.simpleInput} placeholder="YYYY-MM-DD" placeholderTextColor={C.t3} value={discountStartDate} onChangeText={setDiscountStartDate} />
                    </View>
                    <View style={{ flex: 1, marginLeft: 8 }}>
                      <Text style={styles.quickLabel}>End Date</Text>
                      <TextInput style={styles.simpleInput} placeholder="YYYY-MM-DD" placeholderTextColor={C.t3} value={discountEndDate} onChangeText={setDiscountEndDate} />
                    </View>
                  </View>
                </View>
              )}
            </View>
          </SectionCard>

          <SectionCard title="Specifications (Optional)" accent={C.purple} changed={!specsEqual(specifications, getOriginalSpecsArray())}>
            <Text style={styles.sectionHint}>Add product details like storage, color, weight, material</Text>
            {specifications.map((spec, index) => (
              <View key={index} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10 }}>
                <View style={{ flex: 1 }}>
                  <TextInput style={styles.specInput} placeholder="Spec name (e.g. Color)" placeholderTextColor={C.t3} value={spec.key} onChangeText={(v) => updateSpecField(index, 'key', v)} />
                </View>
                <View style={{ flex: 1 }}>
                  <TextInput style={styles.specInput} placeholder="Value (e.g. Red)" placeholderTextColor={C.t3} value={spec.value} onChangeText={(v) => updateSpecField(index, 'value', v)} />
                </View>
                <TouchableOpacity onPress={() => removeSpecField(index)} style={{ padding: 6 }}>
                  <Ionicons name="close-circle" size={22} color={C.danger} />
                </TouchableOpacity>
              </View>
            ))}
            <TouchableOpacity style={styles.addSpecBtn} onPress={addSpecField} activeOpacity={0.8}>
              <Ionicons name="add-circle-outline" size={20} color={C.brand} />
              <Text style={styles.addSpecBtnText}>Add Specification</Text>
            </TouchableOpacity>
          </SectionCard>

          <SectionCard
            title="Location"
            accent={C.brandL}
            changed={
              campus !== (originalProduct?.campus || '') ||
              city !== (originalProduct?.location?.city || '') ||
              area !== (originalProduct?.location?.area || '')
            }
          >
           

            <ComboLocationPicker
              label="City (optional)"
              placeholder="Select a city"
              items={cityOptions}
              selectedValue={city}
              onSelect={(v) => { setCity(v); setArea(''); }}
              customPlaceholder="Type a city that isn't listed"
              icon="location-outline"
              style={{ marginBottom: 14 }}
            />

            <ComboLocationPicker
              label="Area / Suburb (optional)"
              placeholder={city ? 'Select an area' : 'Pick a city first'}
              items={suburbOptions}
              selectedValue={area}
              onSelect={setArea}
              customPlaceholder="Type your area or street"
              icon="home-outline"
              style={{ marginBottom: 4 }}
            />
          </SectionCard>

          <SectionCard title="Description & Tags" accent={C.brandBorder} changed={description !== (originalProduct?.description || '') || !tagsEqual(selectedTags, originalProduct?.tags || [])}>
            <FloatingInput label="Description" icon="document-text-outline" placeholder="Describe your item, reason for selling, etc." value={description} onChangeText={setDescription} multiline />
            <Text style={[styles.quickLabel, { marginTop: 4 }]}>Tags <Text style={styles.optional}>(optional)</Text></Text>
            <View style={styles.tagsGrid}>
              {AVAILABLE_TAGS.map(({ key, icon }) => {
                const active = selectedTags.includes(key);
                return (
                  <TouchableOpacity key={key} style={[styles.tagChip, active && styles.tagChipActive]} onPress={() => toggleTag(key)} activeOpacity={0.75}>
                    <Ionicons name={icon} size={16} color={active ? C.brand : C.t2} />
                    <Text style={[styles.tagLabel, active && styles.tagLabelActive]}>{formatDisplayName(key)}</Text>
                    {active && <Ionicons name="checkmark-circle" size={12} color={C.brand} />}
                  </TouchableOpacity>
                );
              })}
            </View>
            {selectedTags.length > 0 && (
              <View style={styles.tagCountRow}>
                <Ionicons name="pricetags" size={13} color={C.brand} />
                <Text style={styles.tagCountText}>{selectedTags.length} tag{selectedTags.length > 1 ? 's' : ''} selected</Text>
                <TouchableOpacity onPress={() => setSelectedTags([])}><Text style={styles.tagClearText}>Clear all</Text></TouchableOpacity>
              </View>
            )}
          </SectionCard>

          <View style={styles.actionRow}>
            <TouchableOpacity style={[styles.updateBtn, (!hasChanges || loading) && styles.updateBtnDisabled]} onPress={handleUpdate} disabled={!hasChanges || loading} activeOpacity={0.88}>
              {loading ? <ActivityIndicator size="small" color="#fff" /> : (
                <>
                  <Ionicons name="save-outline" size={20} color="#fff" />
                  <Text style={styles.updateBtnText}>{hasChanges ? 'Save Changes' : 'No Changes'}</Text>
                </>
              )}
            </TouchableOpacity>
            <TouchableOpacity style={styles.deleteListingBtn} onPress={handleDelete} activeOpacity={0.8}>
              <Ionicons name="trash-outline" size={20} color={C.danger} />
            </TouchableOpacity>
          </View>
          <View style={{ height: 40 }} />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

// ─── Styles ─────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.bg },
  header: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 16, paddingVertical: 14, gap: 12,
    borderBottomWidth: 1, borderBottomColor: C.border, backgroundColor: C.surface,
  },
  backBtn: {
    width: 36, height: 36, borderRadius: 18,
    backgroundColor: C.elev, justifyContent: 'center', alignItems: 'center',
  },
  headerCenter: { flex: 1 },
  headerTitle: { fontSize: 19, fontWeight: '800', color: C.t1, letterSpacing: -0.3 },
  headerSub: { fontSize: 13, color: C.t3, marginTop: 2 },
  deleteBtn: {
    width: 36, height: 36, borderRadius: 18,
    backgroundColor: C.dangerBg, justifyContent: 'center', alignItems: 'center',
  },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 16, paddingHorizontal: 32 },
  loadingText: { fontSize: 16, color: C.t2, fontWeight: '500' },
  errorText: { fontSize: 15, color: C.danger, textAlign: 'center', fontWeight: '500' },
  retryBtn: { marginTop: 8, paddingHorizontal: 24, paddingVertical: 12, backgroundColor: C.brand, borderRadius: 12 },
  retryBtnText: { color: '#fff', fontWeight: '700', fontSize: 14 },
  scrollContent: { paddingHorizontal: 14, paddingTop: 16, paddingBottom: 20 },
  sectionHint: { fontSize: 12, color: C.t3, marginBottom: 12, fontWeight: '500' },

  card: {
    backgroundColor: C.surface, borderRadius: 20, marginBottom: 14,
    flexDirection: 'row', overflow: 'hidden',
    shadowColor: C.black, shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04, shadowRadius: 10, elevation: 3,
    borderWidth: 1, borderColor: C.border,
  },
  cardAccent: { width: 4 },
  cardInner: { flex: 1, padding: 18 },
  cardHeader: {
    flexDirection: 'row', alignItems: 'center',
    justifyContent: 'space-between', marginBottom: 18,
  },
  cardTitle: { fontSize: 16, fontWeight: '800', color: C.t1 },
  changedBadge: {
    backgroundColor: C.accentBg, paddingHorizontal: 10, paddingVertical: 4,
    borderRadius: 12, borderWidth: 1, borderColor: C.accentBorder,
  },
  changedBadgeText: { fontSize: 11, fontWeight: '700', color: C.accent },

  floatWrap: {
    borderWidth: 1.5, borderColor: C.border, borderRadius: 14,
    paddingHorizontal: 14, paddingTop: 10, paddingBottom: 12,
    backgroundColor: C.elev, marginBottom: 14,
  },
  floatWrapFocused: { borderColor: C.brand, backgroundColor: C.surface },
  floatWrapMulti: { paddingBottom: 16 },
  floatHeader: { flexDirection: 'row', alignItems: 'center', gap: 5, marginBottom: 6 },
  floatLabel: {
    fontSize: 11, fontWeight: '700', color: C.t3,
    letterSpacing: 0.3, textTransform: 'uppercase',
  },
  floatLabelFocused: { color: C.brand },
  floatInput: { fontSize: 15.5, color: C.t1, padding: 0 },
  floatInputMulti: { height: 90, textAlignVertical: 'top' },

  imageGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  imageThumbWrap: {
    width: (width - 68) / 3, height: (width - 68) / 3,
    borderRadius: 12, overflow: 'hidden', position: 'relative',
  },
  imageThumb: { width: '100%', height: '100%' },
  imageRemoveBtn: { position: 'absolute', top: 4, right: 4 },
  coverBadge: {
    position: 'absolute', bottom: 6, left: 6,
    backgroundColor: 'rgba(0,0,0,0.6)',
    paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6,
  },
  coverBadgeText: { color: '#fff', fontSize: 10, fontWeight: '700' },
  imageAddBtn: {
    width: (width - 68) / 3, height: (width - 68) / 3,
    borderRadius: 12, borderWidth: 1.5, borderColor: C.brandBorder,
    borderStyle: 'dashed', backgroundColor: C.brandBg,
    justifyContent: 'center', alignItems: 'center', gap: 4,
  },
  imageAddText: { fontSize: 11, color: C.brand, fontWeight: '600' },
  removedImagesBar: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    marginTop: 12, paddingVertical: 10, paddingHorizontal: 12,
    backgroundColor: C.accentBg, borderRadius: 10,
    borderWidth: 1, borderColor: C.accentBorder,
  },
  removedImagesText: { fontSize: 12, fontWeight: '600', color: C.accent, flex: 1 },

  quickLabel: {
    fontSize: 12, fontWeight: '700', color: C.t2,
    letterSpacing: 0.3, textTransform: 'uppercase',
    marginBottom: 8, marginTop: 4,
  },
  required: { color: C.danger },
  optional: { color: C.t3, fontWeight: '500', textTransform: 'none', fontSize: 12 },

  priceInputFull: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: C.elev, borderWidth: 1.5, borderColor: C.border,
    borderRadius: 14, overflow: 'hidden', marginBottom: 14,
  },
  currencyTag: {
    backgroundColor: C.brandBg, paddingHorizontal: 14, height: 52,
    justifyContent: 'center', borderRightWidth: 1, borderRightColor: C.border,
  },
  currencyText: { fontSize: 15, fontWeight: '800', color: C.brand },
  priceInputField: {
    flex: 1, paddingHorizontal: 14,
    fontSize: 17, fontWeight: '700', color: C.t1,
  },

  negotiableBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    paddingHorizontal: 14, paddingVertical: 12, borderRadius: 12,
    backgroundColor: C.elev, borderWidth: 1.5, borderColor: C.border,
    marginBottom: 14,
  },
  negotiableBtnActive: { backgroundColor: C.brand, borderColor: C.brand },
  negotiableText: { fontSize: 13, fontWeight: '600', color: C.t2 },
  negotiableTextActive: { color: '#fff' },

  simpleInput: {
    backgroundColor: C.elev, borderWidth: 1.5, borderColor: C.border,
    borderRadius: 14, paddingHorizontal: 14, paddingVertical: 13,
    fontSize: 16, color: C.t1, fontWeight: '600', marginBottom: 14,
  },

  availRow: { flexDirection: 'row', gap: 10, marginBottom: 4 },
  availOption: {
    flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8,
    paddingHorizontal: 14, paddingVertical: 12, borderRadius: 12,
    backgroundColor: C.elev, borderWidth: 1.5, borderColor: 'transparent',
  },
  availOptionActive: { backgroundColor: C.successBg, borderColor: C.success },
  availOptionInactive: { backgroundColor: C.dangerBg, borderColor: C.danger },
  availDot: { width: 9, height: 9, borderRadius: 5 },
  availText: { fontSize: 13, fontWeight: '600', color: C.t2 },
  availTextActive: { color: C.success },
  availTextInactive: { color: C.danger },

  discountToggle: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    paddingHorizontal: 14, paddingVertical: 12, borderRadius: 12,
    backgroundColor: C.accentBg, borderWidth: 1.5, borderColor: C.accentBorder,
    marginBottom: 4,
  },
  discountToggleActive: { backgroundColor: C.accent, borderColor: C.accent },
  discountToggleText: { fontSize: 13, fontWeight: '600', color: C.accent, flex: 1 },
  discountToggleTextActive: { color: '#fff' },
  discountFields: { paddingTop: 8, paddingHorizontal: 4 },
  dateRow: { flexDirection: 'row', alignItems: 'flex-start' },

  specInput: {
    backgroundColor: C.elev, borderWidth: 1.5, borderColor: C.border,
    borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12,
    fontSize: 14, color: C.t1,
  },
  addSpecBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    paddingVertical: 12, borderRadius: 12, borderWidth: 1.5,
    borderColor: C.brandBorder, borderStyle: 'dashed',
    backgroundColor: C.brandBg, marginTop: 4,
  },
  addSpecBtnText: { fontSize: 13, fontWeight: '600', color: C.brand },

  tagsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
  tagChip: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    paddingHorizontal: 11, paddingVertical: 7, borderRadius: 22,
    backgroundColor: C.elev, borderWidth: 1.5, borderColor: 'transparent',
  },
  tagChipActive: { backgroundColor: C.brandBg, borderColor: C.brandBorder },
  tagEmoji: { fontSize: 13 },
  tagLabel: { fontSize: 12.5, color: C.t2, fontWeight: '500' },
  tagLabelActive: { color: C.brand, fontWeight: '700' },
  tagCountRow: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    marginTop: 4, paddingTop: 12,
    borderTopWidth: 1, borderTopColor: C.border,
  },
  tagCountText: { fontSize: 12, color: C.brand, fontWeight: '600', flex: 1 },
  tagClearText: { fontSize: 12, color: C.danger, fontWeight: '600' },

  actionRow: { flexDirection: 'row', gap: 10, marginTop: 4 },
  updateBtn: {
    flex: 1, backgroundColor: C.brand, paddingVertical: 18, paddingHorizontal: 24,
    borderRadius: 18, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 10,
    shadowColor: C.brand, shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.3, shadowRadius: 14, elevation: 8,
  },
  updateBtnDisabled: { backgroundColor: C.brandBorder, shadowOpacity: 0 },
  updateBtnText: { fontSize: 16, fontWeight: '800', color: '#fff', letterSpacing: 0.2 },
  deleteListingBtn: {
    width: 56, height: 56, borderRadius: 18,
    backgroundColor: C.surface, borderWidth: 1.5, borderColor: C.dangerBorder,
    justifyContent: 'center', alignItems: 'center',
  },
});

export default UpdateProductScreen;