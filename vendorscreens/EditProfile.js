// src/vendorscreens/AccountScreen.js
import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Image,
  StyleSheet,
  ActivityIndicator,
  Alert,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  RefreshControl,
  Dimensions,
  Animated,
  Linking,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { launchImageLibrary, launchCamera } from 'react-native-image-picker';
import { updateProfile } from '../apis/vendorApi';
import { useVendor } from '../context/VendorContext';
import Toast from 'react-native-toast-message';
import { useAuth } from '../context/AuthContext';
import { useNavigation } from '@react-navigation/native';
import { shareVendorProfile } from '../utils/shareUtils';

const { width } = Dimensions.get('window');

const BANNER_HEIGHT = 180;
const AVATAR_SIZE = 90;
const AVATAR_OFFSET = AVATAR_SIZE / 2;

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

  purple:       '#7C3AED',
  purpleBg:     '#F5F3FF',

  white:        '#FFFFFF',
  black:        '#000000',
};

const CAMPUS_LABELS = {
  UG: 'University of Ghana', KNUST: 'KNUST', UCC: 'University of Cape Coast',
  UEW: 'University of Education, Winneba', UPSA: 'UPSA', GIMPA: 'GIMPA',
  ASHESI: 'Ashesi University', ATU: 'Accra Technical University', OTHER: 'Other',
};

const CATEGORY_LABELS = {
  'electronics': 'Electronics', 'phones and tablets': 'Phones & Tablets',
  'computers and laptops': 'Computers & Laptops', 'gaming': 'Gaming',
  'fashion': 'Fashion', 'books-course-materials': 'Books & Course Materials',
  'hostel-items': 'Hostel Items', 'appliances': 'Appliances',
  'furniture': 'Furniture', 'beauty and grooming': 'Beauty & Grooming',
  'sports and fitness': 'Sports & Fitness', 'accessories': 'Accessories',
  'food and drinks': 'Food & Drinks', 'services': 'Services', 'other': 'Other',
};

const BUSINESS_TYPE_LABELS = {
  'product': 'Products',
  'service': 'Services',
  'both': 'Products & Services',
};

const SettingsRow = ({ iconName, iconBg, iconColor, label, value, onPress, isLast = false }) => (
  <TouchableOpacity
    style={[styles.settingsRow, isLast && styles.settingsRowLast]}
    onPress={onPress}
    activeOpacity={onPress ? 0.7 : 1}
    disabled={!onPress}
  >
    <View style={[styles.rowIcon, { backgroundColor: iconBg }]}>
      <Ionicons name={iconName} size={17} color={iconColor} />
    </View>
    <View style={styles.rowBody}>
      <Text style={styles.rowLabel}>{label}</Text>
      {value ? <Text style={styles.rowValue}>{value}</Text> : null}
    </View>
    {onPress && <Ionicons name="chevron-forward" size={16} color={C.t3} />}
  </TouchableOpacity>
);

const Section = ({ label, children }) => (
  <View style={styles.section}>
    <Text style={styles.sectionLabel}>{label}</Text>
    <View style={styles.sectionCard}>{children}</View>
  </View>
);

const Field = ({ label, value, onChangeText, placeholder, keyboardType, editable = true, multiline }) => (
  <View style={styles.fieldGroup}>
    <Text style={styles.fieldLabel}>{label}</Text>
    <TextInput
      style={[styles.fieldInput, !editable && styles.fieldInputDisabled, multiline && styles.fieldInputMultiline]}
      value={value}
      onChangeText={onChangeText}
      placeholder={placeholder}
      placeholderTextColor={C.t3}
      keyboardType={keyboardType || 'default'}
      editable={editable}
      multiline={multiline}
      textAlignVertical={multiline ? 'top' : 'center'}
    />
  </View>
);

const VendorAccountScreen = () => {
  const navigation = useNavigation();
  const { logoutUser, user } = useAuth();

  const {
    profile,
    loading: contextLoading,
    refreshing: contextRefreshing,
    refreshVendorData,
    refetchProfile,
  } = useVendor();

  const [submitting, setSubmitting] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [sharing, setSharing] = useState(false);

  // Local form state
  const [name, setName] = useState('');
  const [storeName, setStoreName] = useState('');
  const [phone, setPhone] = useState('');
  const [campus, setCampus] = useState('');
  const [city, setCity] = useState('');
  const [area, setArea] = useState('');
  const [bio, setBio] = useState('');
  const [businessType, setBusinessType] = useState('');
  const [openingHours, setOpeningHours] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [instagram, setInstagram] = useState('');

  const [existingBanner, setExistingBanner] = useState('');
  const [existingProfile, setExistingProfile] = useState('');
  const [bannerPreview, setBannerPreview] = useState('');
  const [profilePreview, setProfilePreview] = useState('');
  const [newBanner, setNewBanner] = useState(null);
  const [newProfile, setNewProfile] = useState(null);
  const [removeBanner, setRemoveBanner] = useState(false);
  const [removeProfile, setRemoveProfile] = useState(false);

  const fadeAnim = useRef(new Animated.Value(0)).current;

  // Initialize local state from context profile
  useEffect(() => {
    if (profile) {
      setName(profile.name || '');
      setStoreName(profile.storeName || '');
      setPhone(profile.phone || '');
      setCampus(profile.campus || '');
      setCity(profile.location?.city || '');
      setArea(profile.location?.area || '');
      setBio(profile.bio || '');
      setBusinessType(profile.businessType || '');
      setOpeningHours(profile.openingHours || '');
      setWhatsapp(profile.whatsapp || '');
      setInstagram(profile.instagram || '');
      setExistingBanner(profile.storeBanner || '');
      setExistingProfile(profile.profileImage || '');
      setBannerPreview(profile.storeBanner || '');
      setProfilePreview(profile.profileImage || '');

      Animated.timing(fadeAnim, { toValue: 1, duration: 400, useNativeDriver: true }).start();
    }
  }, [profile]);

  const onRefresh = () => refreshVendorData();

  const handleShareProfile = async () => {
    if (sharing || !profile) return;
    setSharing(true);
    try {
      const vendorData = {
        _id: profile._id || profile.id || '',
        id: profile._id || profile.id || '',
        name: profile.storeName || profile.name || 'Vendor',
        shopName: profile.storeName,
        description: profile.bio,
        avatar: profile.profileImage || profile.profileImage,
        logo: profile.profileImage || profile.profileImage,
        image: profile.storeBanner || profile.storeBanner,
        rating: profile.rating || 0,
        totalProducts: profile.products?.length || 0,
      };
      const result = await shareVendorProfile(vendorData);
      if (result?.success) {
        Toast.show({ type: 'success', text1: 'Profile shared successfully!' });
      } else if (!result?.cancelled) {
        Toast.show({ type: 'error', text1: 'Failed to share profile' });
      }
    } catch (error) {
      console.error('Share error:', error);
      Toast.show({ type: 'error', text1: 'Could not share profile' });
    } finally {
      setSharing(false);
    }
  };

  const pickImage = (type) => {
    Alert.alert(type === 'banner' ? 'Store Banner' : 'Profile Photo', 'Choose a source', [
      {
        text: '📷  Camera',
        onPress: () => {
          launchCamera(
            { mediaType: 'photo', quality: 0.85, maxWidth: type === 'banner' ? 1200 : 800, maxHeight: type === 'banner' ? 600 : 800 },
            (response) => {
              if (!response.didCancel && response.assets?.length > 0) {
                const asset = response.assets[0];
                const imgObj = {
                  uri: Platform.OS === 'ios' ? asset.uri.replace('file://', '') : asset.uri,
                  type: asset.type || 'image/jpeg',
                  name: asset.fileName || `${type}_${Date.now()}.jpg`,
                };
                if (type === 'banner') { setNewBanner(imgObj); setBannerPreview(asset.uri); setRemoveBanner(false); }
                else { setNewProfile(imgObj); setProfilePreview(asset.uri); setRemoveProfile(false); }
              }
            }
          );
        },
      },
      {
        text: '🖼️  Photo Library',
        onPress: () => {
          launchImageLibrary(
            { mediaType: 'photo', quality: 0.85, maxWidth: type === 'banner' ? 1200 : 800, maxHeight: type === 'banner' ? 600 : 800 },
            (response) => {
              if (!response.didCancel && response.assets?.length > 0) {
                const asset = response.assets[0];
                const imgObj = {
                  uri: Platform.OS === 'ios' ? asset.uri.replace('file://', '') : asset.uri,
                  type: asset.type || 'image/jpeg',
                  name: asset.fileName || `${type}_${Date.now()}.jpg`,
                };
                if (type === 'banner') { setNewBanner(imgObj); setBannerPreview(asset.uri); setRemoveBanner(false); }
                else { setNewProfile(imgObj); setProfilePreview(asset.uri); setRemoveProfile(false); }
              }
            }
          );
        },
      },
      { text: 'Cancel', style: 'cancel' },
    ]);
  };

  const removeImage = (type) => {
    Alert.alert('Remove Image', `Remove your ${type === 'banner' ? 'store banner' : 'profile photo'}?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove', style: 'destructive',
        onPress: () => {
          if (type === 'banner') {
            if (newBanner) { setNewBanner(null); setBannerPreview(existingBanner); }
            else { setRemoveBanner(true); setBannerPreview(''); }
          } else {
            if (newProfile) { setNewProfile(null); setProfilePreview(existingProfile); }
            else { setRemoveProfile(true); setProfilePreview(''); }
          }
        },
      },
    ]);
  };

  const handleSave = async () => {
    if (!name.trim()) {
      Alert.alert('Required', 'Store name is required.');
      return;
    }
    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('name', name.trim());
      if (storeName.trim()) formData.append('storeName', storeName.trim());
      if (phone.trim()) formData.append('phone', phone.trim());
      if (campus) formData.append('campus', campus);
      if (city.trim()) formData.append('city', city.trim());
      if (area.trim()) formData.append('area', area.trim());
      if (bio.trim()) formData.append('bio', bio.trim());
      if (businessType) formData.append('businessType', businessType);
      if (openingHours.trim()) formData.append('openingHours', openingHours.trim());
      if (whatsapp.trim()) formData.append('whatsapp', whatsapp.trim());
      if (instagram.trim()) formData.append('instagram', instagram.trim());
      if (newBanner) formData.append('storeBanner', newBanner);
      else if (removeBanner) formData.append('removeStoreBanner', 'true');
      if (newProfile) formData.append('profileImage', newProfile);
      else if (removeProfile) formData.append('removeProfileImage', 'true');

      const res = await updateProfile(formData, { headers: { 'Content-Type': 'multipart/form-data' } });

      if (res.status === 200 || res.data?.success) {
        Toast.show({ type: 'success', text1: 'Profile updated' });
        setIsEditing(false);
        setNewBanner(null); setNewProfile(null);
        setRemoveBanner(false); setRemoveProfile(false);
        refetchProfile();
      }
    } catch (err) {
      const message = err?.response?.data?.message || err?.message || 'Update failed';
      Toast.show({ type: 'error', text1: 'Update failed', text2: message });
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancelEdit = () => {
    if (profile) {
      setName(profile.name || '');
      setStoreName(profile.storeName || '');
      setPhone(profile.phone || '');
      setCampus(profile.campus || '');
      setCity(profile.location?.city || '');
      setArea(profile.location?.area || '');
      setBio(profile.bio || '');
      setBusinessType(profile.businessType || '');
      setOpeningHours(profile.openingHours || '');
      setWhatsapp(profile.whatsapp || '');
      setInstagram(profile.instagram || '');
      setBannerPreview(profile.storeBanner || '');
      setProfilePreview(profile.profileImage || '');
      setExistingBanner(profile.storeBanner || '');
      setExistingProfile(profile.profileImage || '');
    }
    setNewBanner(null); setNewProfile(null);
    setRemoveBanner(false); setRemoveProfile(false);
    setIsEditing(false);
  };

  const handleLogout = () => {
    Alert.alert('Log out', 'Are you sure you want to log out?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Log out', style: 'destructive', onPress: async () => {
        try { await logoutUser(); } catch { Alert.alert('Error', 'Could not log out.'); }
      }},
    ]);
  };

  if (contextLoading && !profile) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.headerIconBtn}>
            <Ionicons name="arrow-back" size={20} color={C.t1} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Account</Text>
          <View style={{ width: 36 }} />
        </View>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={C.brand} />
        </View>
      </SafeAreaView>
    );
  }

  const isVerified = profile?.isVerified;
  const rating = profile?.rating || 0;
  const categories = profile?.categories || [];

  const followersCount = user?.followers?.length || user?.followersCount || 0;
  const followingCount = user?.following?.length || user?.followingCount || 0;

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.headerIconBtn}>
            <Ionicons name="arrow-back" size={20} color={C.t1} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Account</Text>
          {isEditing ? (
            <View style={styles.headerActions}>
              <TouchableOpacity style={styles.cancelBtn} onPress={handleCancelEdit}>
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.saveBtn} onPress={handleSave} disabled={submitting}>
                {submitting ? <ActivityIndicator size="small" color="#fff" /> : <Text style={styles.saveBtnText}>Save</Text>}
              </TouchableOpacity>
            </View>
          ) : (
            <TouchableOpacity style={styles.editIconBtn} onPress={() => setIsEditing(true)}>
              <Ionicons name="create-outline" size={20} color="#fff" />
            </TouchableOpacity>
          )}
        </View>

        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={contextRefreshing} onRefresh={onRefresh} tintColor={C.brand} colors={[C.brand]} />}
        >
          <Animated.View style={{ opacity: fadeAnim }}>
            {/* Profile Hero */}
            <View style={styles.profileHeroBlock}>
              <View style={styles.bannerContainer}>
                {bannerPreview ? (
                  <>
                    <Image source={{ uri: bannerPreview }} style={styles.bannerImage} resizeMode="cover" />
                    {isEditing ? (
                      <View style={styles.bannerControls}>
                        <TouchableOpacity style={styles.bannerCtrlBtn} onPress={() => pickImage('banner')}>
                          <Ionicons name="camera-outline" size={14} color="#fff" />
                          <Text style={styles.bannerCtrlText}>Change</Text>
                        </TouchableOpacity>
                        <TouchableOpacity style={[styles.bannerCtrlBtn, styles.bannerCtrlBtnRed]} onPress={() => removeImage('banner')}>
                          <Ionicons name="trash-outline" size={14} color="#fff" />
                        </TouchableOpacity>
                      </View>
                    ) : (
                      <TouchableOpacity style={styles.shareBannerBtn} onPress={handleShareProfile} disabled={sharing} activeOpacity={0.8}>
                        {sharing ? <ActivityIndicator size="small" color="#fff" /> : <Ionicons name="share-outline" size={18} color="#fff" />}
                      </TouchableOpacity>
                    )}
                  </>
                ) : (
                  <TouchableOpacity
                    style={styles.bannerEmpty}
                    onPress={() => isEditing && pickImage('banner')}
                    activeOpacity={isEditing ? 0.85 : 1}
                    disabled={!isEditing}
                  >
                    <View style={styles.bannerEmptyIconWrap}>
                      <Ionicons name="image-outline" size={26} color={C.brand} />
                    </View>
                    {isEditing && <Text style={styles.bannerEmptyText}>Add store banner</Text>}
                  </TouchableOpacity>
                )}
              </View>

              <View style={styles.avatarRow}>
                <View style={styles.avatarPosWrap}>
                  <View style={styles.avatarRing}>
                    {profilePreview ? (
                      <Image source={{ uri: profilePreview }} style={styles.avatarImage} />
                    ) : (
                      <View style={styles.avatarPlaceholder}>
                        <Text style={styles.avatarInitial}>{name?.charAt(0)?.toUpperCase() || '?'}</Text>
                      </View>
                    )}
                  </View>
                  {isEditing && (
                    <TouchableOpacity style={styles.avatarCameraBtn} onPress={() => pickImage('profile')}>
                      <Ionicons name="camera" size={12} color="#fff" />
                    </TouchableOpacity>
                  )}
                </View>
                {!isEditing && (
                  <TouchableOpacity style={styles.shareProfileBtn} onPress={handleShareProfile} disabled={sharing} activeOpacity={0.8}>
                    {sharing ? <ActivityIndicator size="small" color={C.brand} /> : (
                      <>
                        <Ionicons name="share-social-outline" size={16} color={C.brand} />
                        <Text style={styles.shareProfileBtnText}>Share Profile</Text>
                      </>
                    )}
                  </TouchableOpacity>
                )}
              </View>

              <View style={styles.profileMeta}>
                <View style={styles.profileNameRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.profileName}>{name || 'Your Store'}</Text>
                    {storeName ? <Text style={styles.profileStoreName}>{storeName}</Text> : null}
                  </View>
                </View>
                <Text style={styles.profileLocation}>
                  {campus ? CAMPUS_LABELS[campus] || campus : ''}
                  {city ? ` · ${city}` : ''}
                </Text>

                {/* Followers & Following - Circular icon cards */}
                <View style={styles.followStatsRow}>
                  <TouchableOpacity
                    style={styles.followStatCard}
                    onPress={() => navigation.navigate('Followers')}
                    activeOpacity={0.75}
                  >
                    <View style={[styles.followStatIcon, { backgroundColor: C.infoBg }]}>
                      <Ionicons name="people-outline" size={20} color={C.info} />
                    </View>
                    <Text style={styles.followStatValue}>{followersCount}</Text>
                    <Text style={styles.followStatLabel}>Followers</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.followStatCard}
                    onPress={() => navigation.navigate('Following')}
                    activeOpacity={0.75}
                  >
                    <View style={[styles.followStatIcon, { backgroundColor: C.successBg }]}>
                      <Ionicons name="person-add-outline" size={20} color={C.success} />
                    </View>
                    <Text style={styles.followStatValue}>{followingCount}</Text>
                    <Text style={styles.followStatLabel}>Following</Text>
                  </TouchableOpacity>

                  <View style={styles.followStatCard}>
                    <View style={[styles.followStatIcon, { backgroundColor: C.accentBg }]}>
                      <Ionicons name="star" size={20} color={C.accent} />
                    </View>
                    <Text style={styles.followStatValue}>{rating.toFixed(1)}</Text>
                    <Text style={styles.followStatLabel}>Rating</Text>
                  </View>
                </View>

                <View style={[styles.verifiedChip, !isVerified && styles.pendingChip]}>
                  <View style={[styles.chipDot, !isVerified && styles.chipDotPending]} />
                  <Text style={[styles.chipText, !isVerified && styles.chipTextPending]}>
                    {isVerified ? 'Verified vendor' : 'Pending verification'}
                  </Text>
                </View>
              </View>
            </View>

            <View style={styles.body}>
              <Section label="Store Info">
                <View style={styles.fieldsContainer}>
                  <Field label="Full Name" value={name} onChangeText={setName} placeholder="Your full name" editable={isEditing} />
                  <Field label="Store Name" value={storeName} onChangeText={setStoreName} placeholder="e.g. Kwame's Electronics" editable={isEditing} />
                  <Field label="Phone" value={phone} onChangeText={setPhone} placeholder="02X XXX XXXX" keyboardType="phone-pad" editable={isEditing} />
                  <Field label="Business Type" value={businessType ? BUSINESS_TYPE_LABELS[businessType] || businessType : ''} onChangeText={setBusinessType} placeholder="Not set" editable={false} />
                  <Field label="Campus" value={campus ? CAMPUS_LABELS[campus] || campus : ''} editable={false} placeholder="Not set" />
                  <Field label="City" value={city} onChangeText={setCity} placeholder="e.g. Accra" editable={isEditing} />
                  <Field label="Area / Address" value={area} onChangeText={setArea} placeholder="e.g. Rawlings Circle, Madina" editable={isEditing} />
                  <Field label="Opening Hours" value={openingHours} onChangeText={setOpeningHours} placeholder="e.g. Mon-Fri, 9am-6pm" editable={isEditing} />
                </View>
              </Section>

              <Section label="Categories">
                <View style={styles.categoriesContainer}>
                  {categories.length > 0 ? (
                    <View style={styles.categoriesGrid}>
                      {categories.map(cat => (
                        <View key={cat} style={styles.categoryChip}>
                          <Text style={styles.categoryChipText}>{CATEGORY_LABELS[cat] || cat}</Text>
                        </View>
                      ))}
                    </View>
                  ) : (
                    <Text style={styles.noDataText}>No categories set</Text>
                  )}
                </View>
              </Section>

              <Section label="Social Links">
                <View style={styles.fieldsContainer}>
                  <Field label="WhatsApp" value={whatsapp} onChangeText={setWhatsapp} placeholder="e.g. +233 XX XXX XXXX" keyboardType="phone-pad" editable={isEditing} />
                  <Field label="Instagram" value={instagram} onChangeText={setInstagram} placeholder="e.g. @yourstore" editable={isEditing} />
                </View>
              </Section>

              <Section label="About">
                <View style={styles.fieldsContainer}>
                  <Field label="Bio" value={bio} onChangeText={setBio} placeholder="Tell buyers about yourself..." editable={isEditing} multiline />
                </View>
              </Section>

              <Section label="Community">
                <SettingsRow
                  iconName="newspaper-outline"
                  iconBg={C.purpleBg}
                  iconColor={C.purple}
                  label="My Posts"
                  onPress={() => navigation.navigate('MyFeedPosts')}
                />
                <SettingsRow
                  iconName="bookmark-outline"
                  iconBg={C.accentBg}
                  iconColor={C.accent}
                  label="Saved Posts"
                  value="View your saved items"
                  onPress={() => navigation.navigate('SavedPosts')}
                />
                <SettingsRow
                  iconName="people-outline"
                  iconBg={C.infoBg}
                  iconColor={C.info}
                  label="Followers"
                  value={`${followersCount} followers`}
                  onPress={() => navigation.navigate('Followers')}
                />
                <SettingsRow
                  iconName="person-add-outline"
                  iconBg={C.successBg}
                  iconColor={C.success}
                  label="Following"
                  value={`${followingCount} people`}
                  onPress={() => navigation.navigate('Following')}
                  isLast
                />
              </Section>

              <Section label="Referrals">
                <SettingsRow
                  iconName="people-outline"
                  iconBg={C.successBg}
                  iconColor={C.success}
                  label="Referral Stats"
                  value="Track your referrals & earnings"
                  onPress={() => navigation.navigate('ReferralStats')}
                />
              </Section>

              <Section label="Support">
                <SettingsRow iconName="help-circle-outline" iconBg={C.accentBg} iconColor={C.accent} label="Help & FAQ" value="Common questions answered" onPress={() => navigation.navigate('VendorSupport')} />
                <SettingsRow iconName="chatbubble-ellipses-outline" iconBg={C.brandBg} iconColor={C.brand} label="Contact support" value="Chat with our team" onPress={() => navigation.navigate('VendorSupport')} />
                <SettingsRow iconName="document-text-outline" iconBg={C.elev} iconColor={C.t2} label="Privacy policy" value="Terms & conditions" onPress={() => navigation.navigate('PrivacyPolicy')} />
              </Section>

              <Section label="Account">
                <SettingsRow iconName="log-out-outline" iconBg={C.dangerBg} iconColor={C.danger} label="Log out" onPress={handleLogout} isLast />
              </Section>

              <Text style={styles.versionText}>CediMart Vendor · v5.1.0</Text>
              <View style={{ height: 60 }} />
            </View>
          </Animated.View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

// ─── Styles ─────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.bg },
  header: {
    backgroundColor: C.surface, flexDirection: 'row',
    alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingTop: 10, paddingBottom: 14,
    borderBottomWidth: 1, borderBottomColor: C.border,
  },
  headerIconBtn: {
    width: 36, height: 36, borderRadius: 18,
    backgroundColor: C.elev, justifyContent: 'center', alignItems: 'center',
  },
  headerTitle: { fontSize: 17, fontWeight: '700', color: C.t1 },
  headerActions: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  editIconBtn: {
    width: 36, height: 36, borderRadius: 18,
    backgroundColor: C.brand, justifyContent: 'center', alignItems: 'center',
  },
  cancelBtn: {
    paddingHorizontal: 14, paddingVertical: 7,
    borderRadius: 20, borderWidth: 1.5, borderColor: C.border,
  },
  cancelBtnText: { fontSize: 13, fontWeight: '600', color: C.t1 },
  saveBtn: {
    backgroundColor: C.brand, paddingHorizontal: 18, paddingVertical: 7,
    borderRadius: 20, minWidth: 68, alignItems: 'center',
  },
  saveBtnText: { fontSize: 13, fontWeight: '700', color: '#FFFFFF' },
  scrollContent: { paddingBottom: 20 },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: C.bg },

  profileHeroBlock: { backgroundColor: C.surface, marginBottom: 16 },
  bannerContainer: {
    width: '100%', height: BANNER_HEIGHT,
    backgroundColor: C.brandBg, position: 'relative', overflow: 'hidden',
  },
  bannerImage: { width: '100%', height: '100%', position: 'absolute' },
  bannerControls: { position: 'absolute', bottom: 12, right: 12, flexDirection: 'row', gap: 8 },
  bannerCtrlBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    backgroundColor: 'rgba(0,0,0,0.55)',
    paddingHorizontal: 12, paddingVertical: 7, borderRadius: 20,
  },
  bannerCtrlBtnRed: { backgroundColor: 'rgba(198,40,40,0.8)', paddingHorizontal: 10 },
  bannerCtrlText: { color: '#fff', fontSize: 12, fontWeight: '700' },
  bannerEmpty: {
    flex: 1, justifyContent: 'center', alignItems: 'center', gap: 6,
    borderBottomWidth: 1.5, borderStyle: 'dashed', borderColor: C.brandBorder,
  },
  bannerEmptyIconWrap: {
    width: 54, height: 54, borderRadius: 27,
    backgroundColor: C.brandBg, justifyContent: 'center', alignItems: 'center',
  },
  bannerEmptyText: { fontSize: 13, fontWeight: '600', color: C.brand },

  avatarRow: { paddingHorizontal: 20, marginTop: -AVATAR_OFFSET, flexDirection: 'row', alignItems: 'flex-end' },
  avatarPosWrap: { position: 'relative', marginBottom: 4 },
  avatarRing: {
    width: AVATAR_SIZE + 6, height: AVATAR_SIZE + 6,
    borderRadius: (AVATAR_SIZE + 6) / 2, backgroundColor: '#fff',
    justifyContent: 'center', alignItems: 'center',
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15, shadowRadius: 6, elevation: 5,
  },
  avatarImage: { width: AVATAR_SIZE, height: AVATAR_SIZE, borderRadius: AVATAR_SIZE / 2 },
  avatarPlaceholder: {
    width: AVATAR_SIZE, height: AVATAR_SIZE,
    borderRadius: AVATAR_SIZE / 2, backgroundColor: C.brandBg,
    justifyContent: 'center', alignItems: 'center',
  },
  avatarInitial: { fontSize: 34, fontWeight: '800', color: C.brandD },
  avatarCameraBtn: {
    position: 'absolute', bottom: 4, right: 0,
    width: 26, height: 26, borderRadius: 13,
    backgroundColor: C.brand, justifyContent: 'center', alignItems: 'center',
    borderWidth: 2, borderColor: '#fff',
  },
  profileMeta: { paddingHorizontal: 20, paddingTop: 10, paddingBottom: 18, alignItems: 'flex-start' },
  profileNameRow: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', width: '100%' },
  profileName: { fontSize: 20, fontWeight: '800', color: C.t1, letterSpacing: -0.3 },
  profileStoreName: { fontSize: 14, color: C.t2, fontWeight: '500', marginTop: 2 },
  profileLocation: { fontSize: 13, color: C.t3, marginTop: 2, marginBottom: 14 },

  followStatsRow: {
    flexDirection: 'row', gap: 10, marginBottom: 14, width: '100%',
  },
  followStatCard: {
    flex: 1, alignItems: 'center', gap: 4,
    backgroundColor: C.surface, borderRadius: 16,
    paddingVertical: 12, paddingHorizontal: 8,
    borderWidth: 1, borderColor: C.border,
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04, shadowRadius: 6, elevation: 2,
  },
  followStatIcon: {
    width: 40, height: 40, borderRadius: 20,
    justifyContent: 'center', alignItems: 'center', marginBottom: 2,
  },
  followStatValue: { fontSize: 16, fontWeight: '800', color: C.t1 },
  followStatLabel: { fontSize: 10, color: C.t3, fontWeight: '500' },

  verifiedChip: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: C.successBg, borderRadius: 20,
    paddingHorizontal: 12, paddingVertical: 6,
  },
  pendingChip: { backgroundColor: C.accentBg },
  chipDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: C.success },
  chipDotPending: { backgroundColor: C.accent },
  chipText: { fontSize: 12, fontWeight: '600', color: C.success },
  chipTextPending: { color: C.accent },
  shareBannerBtn: {
    position: 'absolute', top: 12, right: 12,
    width: 36, height: 36, borderRadius: 18,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center', alignItems: 'center', zIndex: 10,
  },
  shareProfileBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: C.brandBg, paddingHorizontal: 14, paddingVertical: 8,
    borderRadius: 20, borderWidth: 1, borderColor: C.brandBorder,
    marginLeft: 'auto', marginBottom: 4,
  },
  shareProfileBtnText: { fontSize: 13, fontWeight: '700', color: C.brand },

  body: { paddingHorizontal: 16 },
  section: { marginBottom: 22 },
  sectionLabel: {
    fontSize: 11, fontWeight: '700', color: C.t3,
    letterSpacing: 0.6, textTransform: 'uppercase',
    marginBottom: 8, paddingLeft: 4,
  },
  sectionCard: { backgroundColor: C.surface, borderRadius: 16, overflow: 'hidden' },
  settingsRow: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    paddingVertical: 13, paddingHorizontal: 16,
    borderBottomWidth: 0.5, borderBottomColor: C.border,
  },
  settingsRowLast: { borderBottomWidth: 0 },
  rowIcon: {
    width: 36, height: 36, borderRadius: 18,
    justifyContent: 'center', alignItems: 'center', flexShrink: 0,
  },
  rowBody: { flex: 1 },
  rowLabel: { fontSize: 14, fontWeight: '600', color: C.t1 },
  rowValue: { fontSize: 11, color: C.t3, marginTop: 1 },
  fieldsContainer: { padding: 16, gap: 14 },
  fieldGroup: {},
  fieldLabel: { fontSize: 13, fontWeight: '600', color: C.t2, marginBottom: 7 },
  fieldInput: {
    backgroundColor: C.elev, borderWidth: 1, borderColor: C.border,
    borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12,
    fontSize: 15, color: C.t1,
  },
  fieldInputDisabled: { backgroundColor: C.elev, color: C.t2 },
  fieldInputMultiline: { height: 80, textAlignVertical: 'top', paddingTop: 12 },
  categoriesContainer: { padding: 16 },
  categoriesGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  categoryChip: {
    backgroundColor: C.brandBg, paddingHorizontal: 12, paddingVertical: 6,
    borderRadius: 20, borderWidth: 1, borderColor: C.brandBorder,
  },
  categoryChipText: { fontSize: 12, fontWeight: '600', color: C.brand },
  noDataText: { fontSize: 13, color: C.t3, fontStyle: 'italic' },
  versionText: { textAlign: 'center', fontSize: 12, color: C.t3, marginTop: 8 },
});

export default VendorAccountScreen;