// src/screens/UserProfileScreen.js
import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  ActivityIndicator,
  RefreshControl,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute } from '@react-navigation/native';
import { useAuth } from '../context/AuthContext';
import { getUserById, followUser } from '../apis/userApi';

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

  gold:         '#F59E0B',
  goldBg:       '#FFFBEB',

  white:        '#FFFFFF',
  black:        '#000000',
};

const CAMPUS_LABELS = {
  UG: 'University of Ghana', KNUST: 'KNUST', UCC: 'University of Cape Coast',
  UEW: 'University of Education, Winneba', UPSA: 'UPSA', GIMPA: 'GIMPA',
  ASHESI: 'Ashesi University', ATU: 'Accra Technical University', OTHER: 'Other',
};

const UserProfileScreen = () => {
  const navigation = useNavigation();
  const route = useRoute();
  const { userId } = route.params;
  const { user: currentUser } = useAuth();

  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [isFollowing, setIsFollowing] = useState(false);
  const [followingLoading, setFollowingLoading] = useState(false);

  const isMe = profile?._id === currentUser?._id;

  const fetchData = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true); else setLoading(true);
    setError(null);
    try {
      const userRes = await getUserById(userId);
      const u = userRes?.data?.data || userRes?.data;
      if (!u) throw new Error('User not found');

      // If the viewed account is actually a vendor, send the user to the
      // richer VendorDetail screen (storefront view) instead of showing a
      // vendor profile without its products/posts.
      if (u.role === 'vendor') {
        navigation.replace('VendorDetail', { vendorId: u._id });
        return;
      }

      setProfile(u);
      setIsFollowing(!!u.isFollowing);
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || 'Could not load this profile.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [userId, navigation]);

  useEffect(() => { fetchData(); }, [fetchData]);

  const onRefresh = () => fetchData(true);

  const handleFollow = async () => {
    if (!profile?._id || isMe || followingLoading) return;
    setFollowingLoading(true);
    try {
      await followUser(profile._id);
      setIsFollowing(v => !v);
    } catch (err) {
      Alert.alert('Error', 'Could not update follow status.');
    } finally {
      setFollowingLoading(false);
    }
  };

  const handleFollowersPress = () => {
    navigation.navigate('Followers', { userId: profile._id });
  };

  const handleFollowingPress = () => {
    navigation.navigate('Following', { userId: profile._id });
  };

  // ── Loading ──
  if (loading) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <View style={styles.header}>
          <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
            <Ionicons name="arrow-back" size={22} color={C.t1} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Profile</Text>
          <View style={{ width: 40 }} />
        </View>
        <View style={styles.loaderContainer}>
          <ActivityIndicator size="large" color={C.brand} />
        </View>
      </SafeAreaView>
    );
  }

  // ── Error ──
  if (error || !profile) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <View style={styles.header}>
          <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
            <Ionicons name="arrow-back" size={22} color={C.t1} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Profile</Text>
          <View style={{ width: 40 }} />
        </View>
        <View style={styles.errorContainer}>
          <Ionicons name="person-circle-outline" size={48} color={C.t3} />
          <Text style={styles.errorText}>{error || 'Profile not found'}</Text>
          <TouchableOpacity style={styles.retryBtn} onPress={() => fetchData()}>
            <Text style={styles.retryBtnText}>Retry</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  const fullName = `${profile.firstName || ''} ${profile.lastName || ''}`.trim() || profile.name || 'User';
  const initial = (profile.firstName || fullName || '?').charAt(0).toUpperCase();
  const followersCount = profile.followersCount ?? profile.followers?.length ?? 0;
  const followingCount = profile.followingCount ?? profile.following?.length ?? 0;

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={22} color={C.t1} />
        </TouchableOpacity>
        <Text style={styles.headerTitle} numberOfLines={1}>{fullName}</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={C.brand} colors={[C.brand]} />
        }
      >
        {/* ── Hero ── */}
        <View style={styles.hero}>
          <View style={styles.avatarWrap}>
            {profile.profileImage ? (
              <Image source={{ uri: profile.profileImage }} style={styles.avatarImg} />
            ) : (
              <View style={styles.avatarPlaceholder}>
                <Text style={styles.avatarInitial}>{initial}</Text>
              </View>
            )}
          </View>
        </View>

        {/* ── Info ── */}
        <View style={styles.info}>
          <Text style={styles.name} numberOfLines={2}>{fullName}</Text>
          {profile.campus && (
            <View style={styles.campusRow}>
              <Ionicons name="school-outline" size={12} color={C.brand} />
              <Text style={styles.campusText}>{CAMPUS_LABELS[profile.campus] || profile.campus}</Text>
            </View>
          )}
          {!!profile.bio && (
            <Text style={styles.bio} numberOfLines={6}>{profile.bio}</Text>
          )}

          {/* Stats — Followers + Following only */}
          <View style={styles.statsRow}>
            <TouchableOpacity style={styles.statItem} onPress={handleFollowersPress} activeOpacity={0.7}>
              <Text style={styles.statValue}>{followersCount}</Text>
              <Text style={styles.statLabel}>Followers</Text>
            </TouchableOpacity>
            <View style={styles.statDivider} />
            <TouchableOpacity style={styles.statItem} onPress={handleFollowingPress} activeOpacity={0.7}>
              <Text style={styles.statValue}>{followingCount}</Text>
              <Text style={styles.statLabel}>Following</Text>
            </TouchableOpacity>
          </View>

          {/* Action */}
          {!isMe && (
            <TouchableOpacity
              style={[styles.followBtn, isFollowing && styles.followBtnActive]}
              onPress={handleFollow}
              disabled={followingLoading}
              activeOpacity={0.85}
            >
              {followingLoading ? (
                <ActivityIndicator size="small" color={isFollowing ? C.brand : '#fff'} />
              ) : (
                <>
                  <Ionicons
                    name={isFollowing ? 'checkmark' : 'person-add-outline'}
                    size={16}
                    color={isFollowing ? C.brand : '#fff'}
                  />
                  <Text style={[styles.followBtnText, isFollowing && styles.followBtnTextActive]}>
                    {isFollowing ? 'Following' : 'Follow'}
                  </Text>
                </>
              )}
            </TouchableOpacity>
          )}

          {isMe && (
            <TouchableOpacity
              style={styles.editBtn}
              onPress={() => navigation.navigate('EditProfile')}
              activeOpacity={0.85}
            >
              <Ionicons name="create-outline" size={16} color={C.brand} />
              <Text style={styles.editBtnText}>Edit Profile</Text>
            </TouchableOpacity>
          )}
        </View>

        <View style={{ height: 40 }} />
      </ScrollView>
    </SafeAreaView>
  );
};

// ─── Styles ───────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.bg },

  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 12, paddingVertical: 10, backgroundColor: C.surface,
    borderBottomWidth: 1, borderBottomColor: C.border,
  },
  backBtn: { width: 40, height: 40, borderRadius: 20, justifyContent: 'center', alignItems: 'center' },
  headerTitle: { fontSize: 16, fontWeight: '700', color: C.t1, flex: 1, textAlign: 'center' },

  loaderContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  errorContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 40, gap: 12 },
  errorText: { fontSize: 15, color: C.t3, textAlign: 'center' },
  retryBtn: { backgroundColor: C.brand, paddingHorizontal: 24, paddingVertical: 10, borderRadius: 20 },
  retryBtnText: { color: '#fff', fontSize: 14, fontWeight: '700' },

  scrollContent: { paddingBottom: 20 },

  // Hero
  hero: {
    height: 120, backgroundColor: C.brand,
    alignItems: 'center', justifyContent: 'flex-end',
    position: 'relative',
  },
  avatarWrap: {
    position: 'absolute', bottom: -48,
    width: 100, height: 100, borderRadius: 50,
    backgroundColor: C.white, padding: 4,
    shadowColor: '#000', shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15, shadowRadius: 8, elevation: 6,
  },
  avatarImg: { width: '100%', height: '100%', borderRadius: 46 },
  avatarPlaceholder: {
    width: '100%', height: '100%', borderRadius: 46,
    backgroundColor: C.brandBg, justifyContent: 'center', alignItems: 'center',
  },
  avatarInitial: { fontSize: 34, fontWeight: '800', color: C.brand },

  // Info
  info: { paddingHorizontal: 20, paddingTop: 60, paddingBottom: 16, alignItems: 'center' },
  name: { fontSize: 22, fontWeight: '800', color: C.t1, textAlign: 'center', letterSpacing: -0.3 },
  campusRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 6 },
  campusText: { fontSize: 12, color: C.brand, fontWeight: '600' },
  bio: { fontSize: 14, color: C.t2, lineHeight: 20, textAlign: 'center', marginTop: 10, paddingHorizontal: 12 },

  statsRow: {
    flexDirection: 'row', alignItems: 'center',
    marginTop: 18, paddingVertical: 14, paddingHorizontal: 8,
    backgroundColor: C.elev, borderRadius: 16,
    borderWidth: 1, borderColor: C.border,
    width: '100%',
  },
  statItem: { flex: 1, alignItems: 'center' },
  statValue: { fontSize: 17, fontWeight: '800', color: C.t1 },
  statLabel: { fontSize: 10.5, color: C.t3, fontWeight: '600', marginTop: 2 },
  statDivider: { width: 1, height: 28, backgroundColor: C.border },

  followBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    backgroundColor: C.brand, paddingVertical: 13, borderRadius: 14,
    width: '100%', marginTop: 18,
  },
  followBtnActive: { backgroundColor: C.brandBg, borderWidth: 1, borderColor: C.brand },
  followBtnText: { fontSize: 14, fontWeight: '700', color: '#fff' },
  followBtnTextActive: { color: C.brand },

  editBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    backgroundColor: C.brandBg, paddingVertical: 13, borderRadius: 14,
    width: '100%', marginTop: 18,
    borderWidth: 1, borderColor: C.brandBorder,
  },
  editBtnText: { fontSize: 14, fontWeight: '700', color: C.brand },
});

export default UserProfileScreen;