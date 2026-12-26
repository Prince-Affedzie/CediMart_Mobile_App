// src/screens/main/AccountScreen.js
import React, { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  Image, Alert, ActivityIndicator, Modal, TextInput, StatusBar,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { feedApi } from '../apis/feedApi';

// ─── Navy / Orange / White ─────────────────────────────────────────────────
const C = {
  bg:       '#FFFFFF',
  surface:  '#FFFFFF',
  elev:     '#F3F5F8',
  border:   '#E4E8EE',
  divider:  '#EEF1F5',

  t1:       '#14213D',
  t2:       '#4B5A75',
  t3:       '#7D8797',

  navy:     '#0F2347',
  navy2:    '#1B3566',

  orange:   '#EA580C',
  orangeBg: '#FFF1E3',

  danger:   '#DC2626',
  dangerBg: '#FEF2F2',

  white:    '#FFFFFF',
};

const AccountScreen = ({ navigation }) => {
  const { user, logoutUser, updateUser, deleteAccount, isAuthenticated } = useAuth();
  const { cartItems = [] } = useCart();

  const [loading, setLoading] = useState(false);
  const [editModalVisible, setEditModalVisible] = useState(false);
  const [deleteModalVisible, setDeleteModalVisible] = useState(false);
  const [editField, setEditField] = useState('');
  const [editValue, setEditValue] = useState('');

  // User stats
  const [myPostsCount, setMyPostsCount] = useState(0);
  const [followersCount, setFollowersCount] = useState(0);
  const [followingCount, setFollowingCount] = useState(0);

  useEffect(() => {
    if (isAuthenticated) {
      fetchMyStats();
    }
  }, [isAuthenticated]);

  const fetchMyStats = async () => {
    try {
      const res = await feedApi.getMyFeedPosts({ limit: 1 });
      setMyPostsCount(res.data?.data?.pagination?.total || 0);
    } catch (err) {
      // Silently fail — stats are non-critical
    }
    // Fetch follower/following counts from user data
    setFollowersCount(user?.followersCount || user?.followers?.length || 0);
    setFollowingCount(user?.followingCount || user?.following?.length || 0);
  };

  const handleLogout = () => {
    Alert.alert('Logout', 'Are you sure you want to logout?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Logout', style: 'destructive', onPress: async () => {
        try { setLoading(true); await logoutUser(); }
        catch { Alert.alert('Error', 'Failed to logout.'); }
        finally { setLoading(false); }
      }},
    ]);
  };

  const handleDeleteAccount = () => setDeleteModalVisible(true);
  const confirmDeleteAccount = async () => {
    try {
      setLoading(true);
      await deleteAccount();
    } catch { Alert.alert('Error', 'Something went wrong.'); }
    finally { setLoading(false); setDeleteModalVisible(false); }
  };

  const handleEditField = (field, value) => { setEditField(field); setEditValue(value || ''); setEditModalVisible(true); };
  const handleSaveEdit = async () => {
    if (!editValue.trim()) { Alert.alert('Error', 'Please enter a value'); return; }
    try { setLoading(true); await updateUser({ ...user, [editField]: editValue }); setEditModalVisible(false); Alert.alert('Success', 'Profile updated'); }
    catch { Alert.alert('Error', 'Failed to update profile.'); }
    finally { setLoading(false); }
  };

  const getInitials = () => {
    if (!user) return '?';
    return `${(user.firstName || '').charAt(0)}${(user.lastName || '').charAt(0)}`.toUpperCase();
  };
  const getFullName = () => user ? `${user.firstName || ''} ${user.lastName || ''}`.trim() : '';

  // ── Small render helpers ──
  const renderHeroStat = (value, label, onPress) => (
    <TouchableOpacity style={styles.heroStat} onPress={onPress} activeOpacity={0.7}>
      <Text style={styles.heroStatValue}>{value}</Text>
      <Text style={styles.heroStatLabel}>{label}</Text>
    </TouchableOpacity>
  );

  const renderActivityTile = (title, value, icon, onPress) => (
    <TouchableOpacity style={styles.tile} onPress={onPress} activeOpacity={0.7}>
      <View style={styles.tileIcon}>
        <Ionicons name={icon} size={20} color={C.navy} />
      </View>
      <Text style={styles.tileValue}>{value}</Text>
      <Text style={styles.tileLabel}>{title}</Text>
    </TouchableOpacity>
  );

  // tone: 'default' (navy on grey) | 'accent' (orange) | 'danger' (red)
  const renderMenuItem = (title, hint, icon, onPress, tone = 'default', isLast = false) => {
    const iconBg = tone === 'accent' ? C.orangeBg : tone === 'danger' ? C.dangerBg : C.elev;
    const iconColor = tone === 'accent' ? C.orange : tone === 'danger' ? C.danger : C.navy;
    return (
      <TouchableOpacity
        style={[styles.menuItem, isLast && styles.menuItemLast]}
        onPress={onPress}
        activeOpacity={0.6}
      >
        <View style={styles.menuItemLeft}>
          <View style={[styles.menuIcon, { backgroundColor: iconBg }]}>
            <Ionicons name={icon} size={18} color={iconColor} />
          </View>
          <View style={styles.menuTextWrap}>
            <Text style={[styles.menuItemText, tone === 'danger' && { color: C.danger }]}>{title}</Text>
            {!!hint && <Text style={styles.menuItemHint} numberOfLines={1}>{hint}</Text>}
          </View>
        </View>
        <Ionicons name="chevron-forward" size={16} color="#B4BDCB" />
      </TouchableOpacity>
    );
  };

  const renderSectionTitle = (title) => (
    <Text style={styles.sectionTitle}>{title}</Text>
  );

  // ── NOT LOGGED IN ──
  if (!isAuthenticated) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <StatusBar backgroundColor={C.bg} barStyle="dark-content" />
        <View style={styles.guestWrap}>
          <View style={styles.guestAvatarCircle}>
            <Ionicons name="person-outline" size={46} color={C.navy} />
          </View>
          <Text style={styles.guestTitle}>Welcome!</Text>
          <Text style={styles.guestText}>
            Log in to track your orders, save your favourites and get the best deals from trusted sellers.
          </Text>
          <TouchableOpacity style={styles.loginButton} onPress={() => navigation.navigate('Login')} activeOpacity={0.88}>
            <Ionicons name="log-in-outline" size={18} color="#fff" />
            <Text style={styles.loginButtonText}>Login</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.signupButton} onPress={() => navigation.navigate('SignUp')} activeOpacity={0.88}>
            <Text style={styles.signupButtonText}>Create Account</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <StatusBar backgroundColor={C.bg} barStyle="dark-content" />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>

        {/* ── Profile card ── */}
        <View style={styles.hero}>
          <View style={styles.heroTopRow}>
            <Text style={styles.heroScreenLabel}>My Profile</Text>
            <TouchableOpacity
              style={styles.heroEditBtn}
              onPress={() => handleEditField('firstName', user?.firstName)}
              activeOpacity={0.85}
            >
              <Ionicons name="create-outline" size={14} color={C.navy} />
              <Text style={styles.heroEditText}>Edit</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.heroIdentity}>
            <View style={styles.heroAvatar}>
              {user?.profileImage ? (
                <Image source={{ uri: user.profileImage }} style={styles.heroAvatarImg} />
              ) : (
                <Text style={styles.heroAvatarText}>{getInitials()}</Text>
              )}
            </View>
            <View style={styles.heroUserInfo}>
              <Text style={styles.heroName} numberOfLines={1}>{getFullName()}</Text>
              <Text style={styles.heroHandle} numberOfLines={1}>
                @{user?.username || getFullName().replace(/\s+/g, '').toLowerCase()}
              </Text>
              <View style={styles.heroRoleBadge}>
                <Ionicons name="school-outline" size={11} color="#fff" />
                <Text style={styles.heroRoleText}>{user?.campus || 'CediMart member'}</Text>
              </View>
            </View>
          </View>

          {/* Community stats */}
          <View style={styles.heroStatsRow}>
            {renderHeroStat(myPostsCount, 'Posts', () => navigation.navigate('MyFeedPosts'))}
            <View style={styles.heroStatDivider} />
            {renderHeroStat(followersCount, 'Followers', () => navigation.navigate('Followers'))}
            <View style={styles.heroStatDivider} />
            {renderHeroStat(followingCount, 'Following', () => navigation.navigate('Following'))}
          </View>
        </View>

        {/* ── Activity card (overlaps the profile card) ── */}
        <View style={styles.tilesCard}>
          {renderActivityTile('Orders', user?.orders?.length || 0, 'receipt-outline', () => navigation.navigate('Orders'))}
          {renderActivityTile('Cart', cartItems.length, 'cart-outline', () => navigation.navigate('Cart'))}
          {renderActivityTile('Saved', user?.savedPostsCount || 0, 'bookmark-outline', () => navigation.navigate('SavedPosts'))}
          {renderActivityTile('Posts', myPostsCount, 'newspaper-outline', () => navigation.navigate('MyFeedPosts'))}
        </View>

        {/* ── Community ── */}
        <View style={styles.section}>
          {renderSectionTitle('Community')}
          <View style={styles.menuCard}>
            {renderMenuItem('Saved Posts', 'Posts you bookmarked', 'bookmark-outline', () => navigation.navigate('SavedPosts'))}
            {renderMenuItem('Brands I Follow', 'Sellers and stores you follow', 'people-outline', () => navigation.navigate('Following'), 'default', true)}
          </View>
        </View>

        {/* ── Shopping ── */}
        <View style={styles.section}>
          {renderSectionTitle('Shopping')}
          <View style={styles.menuCard}>
            {renderMenuItem('My Orders', 'Track and review your orders', 'receipt-outline', () => navigation.navigate('Orders'))}
            {renderMenuItem('My Cart', 'Items waiting for checkout', 'cart-outline', () => navigation.navigate('Cart'))}
            {renderMenuItem('Favorites', "Everything you've saved", 'heart-outline', () => navigation.navigate('Favorites'))}
            {renderMenuItem('Earnings & Rewards', 'Referral bonuses and credits', 'gift-outline', () => navigation.navigate('Earnings'), 'accent', true)}
          </View>
        </View>

        {/* ── Settings & Support ── */}
        <View style={styles.section}>
          {renderSectionTitle('Settings & Support')}
          <View style={styles.menuCard}>
            {renderMenuItem('Help & Support', null, 'help-circle-outline', () => navigation.navigate('Support'))}
            {renderMenuItem('About CediMart', null, 'information-circle-outline', () => navigation.navigate('About'))}
            {renderMenuItem('Privacy & Terms', null, 'shield-checkmark-outline', () => navigation.navigate('PrivacyPolicy'), 'default', true)}
          </View>
        </View>

        {/* ── Account ── */}
        <View style={styles.section}>
          {renderSectionTitle('Account')}
          <View style={styles.menuCard}>
            {renderMenuItem('Logout', null, 'log-out-outline', handleLogout)}
            {renderMenuItem('Delete Account', null, 'trash-outline', handleDeleteAccount, 'danger', true)}
          </View>
        </View>

        <View style={{ height: 30 }} />
      </ScrollView>

      {/* Edit Modal */}
      <Modal animationType="slide" transparent visible={editModalVisible} onRequestClose={() => setEditModalVisible(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHandle} />
            <Text style={styles.modalTitle}>Edit {editField.charAt(0).toUpperCase() + editField.slice(1)}</Text>
            <TextInput
              style={styles.modalInput}
              value={editValue}
              onChangeText={setEditValue}
              placeholder={`Enter your ${editField}`}
              placeholderTextColor={C.t3}
              autoCapitalize="none"
              autoFocus
            />
            <View style={styles.modalButtons}>
              <TouchableOpacity style={[styles.modalButton, styles.cancelButton]} onPress={() => setEditModalVisible(false)}>
                <Text style={styles.cancelButtonText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.modalButton, styles.saveButton]} onPress={handleSaveEdit} disabled={loading}>
                {loading ? <ActivityIndicator size="small" color="#fff" /> : <Text style={styles.saveButtonText}>Save</Text>}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Delete Modal */}
      <Modal animationType="fade" transparent visible={deleteModalVisible} onRequestClose={() => setDeleteModalVisible(false)}>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, styles.deleteModalContent]}>
            <View style={styles.deleteIconCircle}><Ionicons name="trash-outline" size={36} color={C.danger} /></View>
            <Text style={styles.deleteModalTitle}>Delete Account?</Text>
            <Text style={styles.deleteModalSubtitle}>This action is permanent and cannot be undone. All your data will be permanently deleted.</Text>
            <View style={styles.modalButtons}>
              <TouchableOpacity style={[styles.modalButton, styles.cancelButton]} onPress={() => setDeleteModalVisible(false)}>
                <Text style={styles.cancelButtonText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.modalButton, styles.deleteButton]} onPress={confirmDeleteAccount} disabled={loading}>
                {loading ? <ActivityIndicator size="small" color="#fff" /> : <Text style={styles.deleteButtonText}>Delete</Text>}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {loading && <View style={styles.loadingOverlay}><ActivityIndicator size="large" color={C.navy} /></View>}
    </SafeAreaView>
  );
};

// ─── Styles ───────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.bg },
  scrollContent: { paddingTop: 8, paddingBottom: 30 },

  // ── Guest ──
  guestWrap: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 32 },
  guestAvatarCircle: { width: 100, height: 100, borderRadius: 50, backgroundColor: C.elev, justifyContent: 'center', alignItems: 'center', marginBottom: 20 },
  guestTitle: { fontSize: 24, fontWeight: '800', color: C.navy, marginBottom: 10, letterSpacing: -0.4 },
  guestText: { fontSize: 14.5, color: C.t2, textAlign: 'center', marginBottom: 28, lineHeight: 22 },
  loginButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: C.orange, width: '100%', paddingVertical: 15, borderRadius: 999, marginBottom: 12, shadowColor: C.orange, shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.3, shadowRadius: 10, elevation: 4 },
  loginButtonText: { color: '#fff', fontSize: 16, fontWeight: '800' },
  signupButton: { width: '100%', paddingVertical: 14, borderRadius: 999, borderWidth: 2, borderColor: C.navy, alignItems: 'center' },
  signupButtonText: { color: C.navy, fontSize: 16, fontWeight: '700' },

  // ── Profile card ──
  hero: { backgroundColor: C.navy, marginHorizontal: 12, borderRadius: 24, paddingHorizontal: 18, paddingTop: 16, paddingBottom: 62 },
  heroTopRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 },
  heroScreenLabel: { fontSize: 15, fontWeight: '700', color: '#fff' },
  heroEditBtn: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: '#fff', paddingHorizontal: 13, paddingVertical: 7, borderRadius: 999 },
  heroEditText: { fontSize: 12.5, fontWeight: '700', color: C.navy },

  heroIdentity: { flexDirection: 'row', alignItems: 'center' },
  heroAvatar: { width: 70, height: 70, borderRadius: 35, backgroundColor: C.navy2, justifyContent: 'center', alignItems: 'center', borderWidth: 3, borderColor: 'rgba(255,255,255,0.9)', overflow: 'hidden', marginRight: 14 },
  heroAvatarImg: { width: '100%', height: '100%' },
  heroAvatarText: { color: '#fff', fontSize: 24, fontWeight: '800' },
  heroUserInfo: { flex: 1 },
  heroName: { fontSize: 19, fontWeight: '800', color: '#fff', marginBottom: 2, letterSpacing: -0.3 },
  heroHandle: { fontSize: 12.5, color: 'rgba(255,255,255,0.7)', marginBottom: 8 },
  heroRoleBadge: { flexDirection: 'row', alignItems: 'center', gap: 5, alignSelf: 'flex-start', backgroundColor: 'rgba(255,255,255,0.12)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.18)', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  heroRoleText: { fontSize: 11, color: '#fff', fontWeight: '600' },

  heroStatsRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around', marginTop: 18, paddingTop: 14, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.16)' },
  heroStat: { alignItems: 'center', flex: 1 },
  heroStatValue: { fontSize: 18, fontWeight: '800', color: '#fff' },
  heroStatLabel: { fontSize: 11.5, color: 'rgba(255,255,255,0.7)', marginTop: 2, fontWeight: '500' },
  heroStatDivider: { width: 1, height: 26, backgroundColor: 'rgba(255,255,255,0.16)' },

  // ── Activity card (overlaps the profile card) ──
  tilesCard: { flexDirection: 'row', backgroundColor: C.surface, marginHorizontal: 24, marginTop: -38, paddingVertical: 14, paddingHorizontal: 6, borderRadius: 20, borderWidth: 1, borderColor: C.border, shadowColor: C.navy, shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.14, shadowRadius: 14, elevation: 6 },
  tile: { flex: 1, alignItems: 'center', gap: 4 },
  tileIcon: { width: 42, height: 42, borderRadius: 14, backgroundColor: C.elev, justifyContent: 'center', alignItems: 'center', marginBottom: 2 },
  tileValue: { fontSize: 18, fontWeight: '800', color: C.navy },
  tileLabel: { fontSize: 11.5, color: C.t3, fontWeight: '600' },

  // ── Sections ──
  section: { marginHorizontal: 16, marginTop: 22 },
  sectionTitle: { fontSize: 13, fontWeight: '700', color: C.t3, marginBottom: 10, marginLeft: 4 },

  // ── Menu ──
  menuCard: { backgroundColor: C.surface, borderRadius: 18, overflow: 'hidden', borderWidth: 1, borderColor: C.border },
  menuItem: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: C.divider },
  menuItemLast: { borderBottomWidth: 0 },
  menuItemLeft: { flexDirection: 'row', alignItems: 'center', flex: 1 },
  menuIcon: { width: 38, height: 38, borderRadius: 12, justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  menuTextWrap: { flex: 1, paddingRight: 8 },
  menuItemText: { fontSize: 14.5, color: C.t1, fontWeight: '600' },
  menuItemHint: { fontSize: 12, color: C.t3, marginTop: 1 },

  // ── Modals ──
  modalOverlay: { flex: 1, backgroundColor: 'rgba(15,35,71,0.5)', justifyContent: 'flex-end' },
  modalContent: { backgroundColor: C.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, paddingBottom: 36 },
  modalHandle: { width: 40, height: 4, borderRadius: 2, backgroundColor: C.border, alignSelf: 'center', marginBottom: 20 },
  deleteModalContent: { alignItems: 'center', paddingBottom: 36 },
  deleteIconCircle: { width: 72, height: 72, borderRadius: 36, backgroundColor: C.dangerBg, justifyContent: 'center', alignItems: 'center', marginBottom: 16 },
  modalTitle: { fontSize: 18, fontWeight: '800', color: C.navy, marginBottom: 16, textAlign: 'center' },
  deleteModalTitle: { fontSize: 20, fontWeight: '800', color: C.danger, marginBottom: 8 },
  deleteModalSubtitle: { fontSize: 14, color: C.t2, textAlign: 'center', marginBottom: 20, lineHeight: 20 },
  modalInput: { borderWidth: 1.5, borderColor: C.border, borderRadius: 12, padding: 14, fontSize: 15, marginBottom: 20, color: C.t1, backgroundColor: C.elev },
  modalButtons: { flexDirection: 'row', gap: 10, width: '100%' },
  modalButton: { flex: 1, paddingVertical: 14, borderRadius: 999, alignItems: 'center' },
  cancelButton: { backgroundColor: C.elev },
  saveButton: { backgroundColor: C.navy },
  deleteButton: { backgroundColor: C.danger },
  cancelButtonText: { color: C.t2, fontSize: 14, fontWeight: '600' },
  saveButtonText: { color: '#fff', fontSize: 14, fontWeight: '700' },
  deleteButtonText: { color: '#fff', fontSize: 14, fontWeight: '700' },

  loadingOverlay: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(255,255,255,0.75)', justifyContent: 'center', alignItems: 'center' },
});

export default AccountScreen;