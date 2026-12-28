// src/screens/FollowingScreen.js
import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Image,
  ActivityIndicator,
  RefreshControl,
  Dimensions,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute } from '@react-navigation/native';
import { useAuth } from '../../context/AuthContext';
import { getFollowing, followUser } from '../../apis/userApi';

const { width } = Dimensions.get('window');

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

  white:        '#FFFFFF',
  black:        '#000000',
};

// ─── User Row ──────────────────────────────────────────────────────────────
const UserRow = ({ user, onPress, onUnfollow }) => {
  const [loading, setLoading] = useState(false);
  const { user: currentUser } = useAuth();
  const isMe = currentUser?._id === user._id;

  const handleUnfollow = async () => {
    if (loading || isMe) return;
    setLoading(true);
    try {
      await followUser(user._id);
      onUnfollow?.(user._id);
    } catch (err) {
      console.error('Unfollow error:', err);
    } finally {
      setLoading(false);
    }
  };

  const name = user.firstName && user.lastName
    ? `${user.firstName} ${user.lastName}`.trim()
    : user.firstName || user.lastName || 'User';
  const initial = (user.firstName || 'U').charAt(0).toUpperCase();

  return (
    <TouchableOpacity
      style={styles.userRow}
      onPress={onPress}
      activeOpacity={0.7}
    >
      {/* Avatar */}
      <View style={styles.avatar}>
        {user.profileImage ? (
          <Image source={{ uri: user.profileImage }} style={styles.avatarImg} />
        ) : (
          <Text style={styles.avatarText}>{initial}</Text>
        )}
      </View>

      {/* Info */}
      <View style={styles.userInfo}>
        <Text style={styles.userName} numberOfLines={1}>{name}</Text>
        {user.campus && (
          <View style={styles.campusRow}>
            <Ionicons name="school-outline" size={11} color={C.brand} />
            <Text style={styles.campusText}>{user.campus}</Text>
          </View>
        )}
        {user.bio && (
          <Text style={styles.bioText} numberOfLines={1}>{user.bio}</Text>
        )}
      </View>

      {/* Following button */}
      {!isMe && (
        <TouchableOpacity
          style={styles.followingBtn}
          onPress={handleUnfollow}
          disabled={loading}
          activeOpacity={0.8}
        >
          {loading ? (
            <ActivityIndicator size="small" color={C.t2} />
          ) : (
            <View style={styles.followingBtnInner}>
              <Ionicons name="checkmark" size={14} color={C.t2} />
              <Text style={styles.followingBtnText}>Following</Text>
            </View>
          )}
        </TouchableOpacity>
      )}
    </TouchableOpacity>
  );
};

// ─── Main Screen ─────────────────────────────────────────────────────────────
const FollowingScreen = () => {
  const navigation = useNavigation();
  const route = useRoute();
  const { userId } = route.params || {};
  const { user: currentUser } = useAuth();

  const [following, setFollowing] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [total, setTotal] = useState(0);

  const targetUserId = userId || currentUser?._id;

  const fetchFollowing = useCallback(async (pageNum = 1, shouldRefresh = false) => {
    try {
      if (shouldRefresh) setRefreshing(true);
      else if (pageNum === 1) setLoading(true);
      else setLoadingMore(true);

      const res = await getFollowing(targetUserId, { page: pageNum, limit: 20 });
      const data = res.data?.data;
      const newFollowing = data?.following || [];

      if (pageNum === 1) {
        setFollowing(newFollowing);
      } else {
        setFollowing(prev => [...prev, ...newFollowing]);
      }

      setTotal(data?.total || 0);
      setHasMore(data?.hasMore ?? (pageNum * 20 < (data?.total || 0)));
      setPage(pageNum);
    } catch (err) {
      console.error('Fetch following error:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
      setLoadingMore(false);
    }
  }, [targetUserId]);

  useEffect(() => { fetchFollowing(1); }, [targetUserId]);

  const handleRefresh = () => fetchFollowing(1, true);
  const handleLoadMore = () => {
    if (hasMore && !loadingMore && !loading) fetchFollowing(page + 1);
  };

  const handleUserPress = (user) => {
    if (user.role === 'vendor') {
      navigation.navigate('VendorDetail', { vendorId: user._id });
    } else {
      navigation.navigate('UserProfile', { userId: user._id });
    }
  };

  const handleUnfollow = (unfollowedId) => {
    setFollowing(prev => prev.filter(u => u._id !== unfollowedId));
    setTotal(prev => Math.max(0, prev - 1));
  };

  const renderItem = ({ item }) => (
    <UserRow
      user={item}
      onPress={() => handleUserPress(item)}
      onUnfollow={handleUnfollow}
    />
  );

  const renderHeader = () => (
    <View>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={22} color={C.t1} />
        </TouchableOpacity>
        <View style={styles.headerCenter}>
          <Text style={styles.headerTitle}>Following</Text>
          {total > 0 && (
            <Text style={styles.headerCount}>{total} {total === 1 ? 'person' : 'people'}</Text>
          )}
        </View>
        <View style={{ width: 40 }} />
      </View>
    </View>
  );

  const renderEmpty = () => {
    if (loading) return null;
    return (
      <View style={styles.emptyContainer}>
        <View style={styles.emptyIconWrap}>
          <Ionicons name="people-outline" size={44} color={C.t3} />
        </View>
        <Text style={styles.emptyTitle}>Not following anyone yet</Text>
        <Text style={styles.emptySubtitle}>
          {targetUserId === currentUser?._id
            ? 'Follow people to see their posts in your feed. Explore the campus community!'
            : 'This user is not following anyone yet.'}
        </Text>
        {targetUserId === currentUser?._id && (
          <TouchableOpacity
            style={styles.exploreBtn}
            onPress={() => navigation.navigate('CampusFeed')}
            activeOpacity={0.85}
          >
            <Ionicons name="compass-outline" size={16} color="#fff" />
            <Text style={styles.exploreBtnText}>Explore Campus Feed</Text>
          </TouchableOpacity>
        )}
      </View>
    );
  };

  const renderFooter = () => {
    if (!loadingMore) return null;
    return (
      <View style={styles.footerLoader}>
        <ActivityIndicator size="small" color={C.brand} />
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <FlatList
        data={following}
        renderItem={renderItem}
        keyExtractor={item => item._id}
        ListHeaderComponent={renderHeader}
        ListEmptyComponent={renderEmpty}
        ListFooterComponent={renderFooter}
        onEndReached={handleLoadMore}
        onEndReachedThreshold={0.4}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor={C.brand}
            colors={[C.brand]}
          />
        }
        contentContainerStyle={[
          styles.listContent,
          following.length === 0 && !loading && styles.listContentEmpty,
        ]}
        showsVerticalScrollIndicator={false}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
      />

      {loading && following.length === 0 && (
        <View style={styles.initialLoader}>
          <ActivityIndicator size="large" color={C.brand} />
          <Text style={styles.loadingText}>Loading following...</Text>
        </View>
      )}
    </SafeAreaView>
  );
};

// ─── Styles ───────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.bg },
  listContent: { paddingBottom: 40 },
  listContentEmpty: { flex: 1 },

  // Header
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 12, paddingVertical: 14, backgroundColor: C.surface,
    borderBottomWidth: 1, borderBottomColor: C.border,
  },
  backBtn: { width: 40, height: 40, borderRadius: 20, justifyContent: 'center', alignItems: 'center' },
  headerCenter: { alignItems: 'center' },
  headerTitle: { fontSize: 17, fontWeight: '800', color: C.t1, letterSpacing: -0.3 },
  headerCount: { fontSize: 12, color: C.t3, marginTop: 2 },

  // User Row
  userRow: {
    flexDirection: 'row', alignItems: 'center',
    paddingVertical: 12, paddingHorizontal: 16,
    backgroundColor: C.surface, gap: 12,
  },
  avatar: {
    width: 48, height: 48, borderRadius: 24,
    backgroundColor: C.brandBg, justifyContent: 'center', alignItems: 'center',
    overflow: 'hidden',
  },
  avatarImg: { width: '100%', height: '100%' },
  avatarText: { fontSize: 18, fontWeight: '700', color: C.brand },
  userInfo: { flex: 1 },
  userName: { fontSize: 15, fontWeight: '600', color: C.t1 },
  campusRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 3 },
  campusText: { fontSize: 12, color: C.brand, fontWeight: '500' },
  bioText: { fontSize: 12, color: C.t3, marginTop: 2 },

  // Following Button
  followingBtn: {
    backgroundColor: C.brandBg,
    paddingHorizontal: 14, paddingVertical: 8,
    borderRadius: 20, borderWidth: 1, borderColor: C.border,
    minWidth: 105, alignItems: 'center',
  },
  followingBtnInner: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
  },
  followingBtnText: { color: C.t2, fontSize: 12.5, fontWeight: '600' },

  separator: { height: 1, backgroundColor: C.border, marginLeft: 76 },

  // Empty
  emptyContainer: { alignItems: 'center', justifyContent: 'center', paddingVertical: 80, paddingHorizontal: 40 },
  emptyIconWrap: {
    width: 80, height: 80, borderRadius: 40,
    backgroundColor: C.elev, justifyContent: 'center', alignItems: 'center',
    marginBottom: 16,
  },
  emptyTitle: { fontSize: 17, fontWeight: '700', color: C.t1, marginBottom: 6 },
  emptySubtitle: { fontSize: 13.5, color: C.t3, textAlign: 'center', lineHeight: 20 },
  exploreBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: C.brand, paddingHorizontal: 20, paddingVertical: 12,
    borderRadius: 25, marginTop: 20,
    shadowColor: C.brand, shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25, shadowRadius: 8, elevation: 6,
  },
  exploreBtnText: { color: '#fff', fontSize: 14, fontWeight: '700' },

  // Loaders
  initialLoader: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center', alignItems: 'center',
    backgroundColor: C.bg, gap: 12,
  },
  loadingText: { fontSize: 14, color: C.t3, fontWeight: '500' },
  footerLoader: { paddingVertical: 20, alignItems: 'center' },
});

export default FollowingScreen;