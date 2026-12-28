// src/screens/feed/MyFeedPostsScreen.js
import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Image,
  ActivityIndicator,
  RefreshControl,
  Alert,
  Dimensions,
  Platform,
  Modal,
  Share,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useNavigation, useIsFocused } from '@react-navigation/native';
import { useVideoPlayer, VideoView } from 'expo-video';
import { getMyFeedPosts, deleteFeedPost } from '../../apis/feedApi';

const { width } = Dimensions.get('window');

// ─── Layout ────────────────────────────────────────────────────────────────
const COLS = 2;
const H_PAD = 16;
const GAP = 12;
const TILE_W = (width - H_PAD * 2 - GAP * (COLS - 1)) / COLS;
const TILE_H = Math.round(TILE_W * 1.25);

// ─── Navy / Orange / White ─────────────────────────────────────────────────
const C = {
  bg:        '#FFFFFF',
  surface:   '#FFFFFF',
  elev:      '#F3F5F8',
  border:    '#E4E8EE',
  navy:      '#0F2347',
  navy2:     '#1B3566',
  orange:    '#EA580C',
  danger:    '#DC2626',
  dangerBg:  '#FEF2F2',
  text:      '#14213D',
  textOff:   '#4B5A75',
  textMuted: '#7D8797',
  white:     '#FFFFFF',
};

const FEED_TYPE_CONFIG = {
  product_reel: { icon: 'pricetag-outline',   label: 'Product' },
  service_reel: { icon: 'construct-outline',  label: 'Service' },
  lifestyle:    { icon: 'camera-outline',     label: 'Lifestyle' },
  campus_event: { icon: 'calendar-outline',   label: 'Event' },
  campus_hack:  { icon: 'bulb-outline',       label: 'Hack' },
  funny_moment: { icon: 'happy-outline',      label: 'Funny' },
  achievement:  { icon: 'trophy-outline',     label: 'Win' },
};

const FILTERS = [
  { key: 'all',   label: 'All',    icon: 'grid-outline' },
  { key: 'video', label: 'Videos', icon: 'play-circle-outline' },
  { key: 'image', label: 'Photos', icon: 'image-outline' },
];

// ─── Helpers ──────────────────────────────────────────────────────────────
const formatCount = (count) => {
  if (!count && count !== 0) return '0';
  if (count >= 1000000) return `${(count / 1000000).toFixed(1)}M`;
  if (count >= 1000) return `${(count / 1000).toFixed(1)}k`;
  return count.toString();
};

const isVideoMedia = (media) =>
  media?.type === 'video' || media?.url?.includes('playlist.m3u8');

// ─── Video preview (only used when a video has no thumbnail) ───────────────
const VideoPreview = ({ url }) => {
  const player = useVideoPlayer(url, (p) => {
    p.loop = true;
    p.muted = true;
  });
  return (
    <VideoView
      style={styles.tileMedia}
      player={player}
      contentFit="cover"
      nativeControls={false}
      pointerEvents="none"
    />
  );
};

// ─── Stats card ───────────────────────────────────────────────────────────
const StatsCard = ({ stats }) => {
  if (!stats) return null;

  const items = [
    { key: 'totalPosts',    label: 'Posts',    icon: 'grid-outline' },
    { key: 'totalLikes',    label: 'Likes',    icon: 'heart-outline' },
    { key: 'totalComments', label: 'Comments', icon: 'chatbubble-outline' },
    { key: 'totalViews',    label: 'Views',    icon: 'eye-outline' },
  ];

  return (
    <View style={styles.statsCard}>
      {items.map((item, i) => (
        <React.Fragment key={item.key}>
          <View style={styles.statItem}>
            <View style={styles.statIcon}>
              <Ionicons name={item.icon} size={15} color={C.white} />
            </View>
            <Text style={styles.statValue}>{formatCount(stats[item.key] || 0)}</Text>
            <Text style={styles.statLabel}>{item.label}</Text>
          </View>
          {i < items.length - 1 && <View style={styles.statDivider} />}
        </React.Fragment>
      ))}
    </View>
  );
};

// ─── Filter chips ─────────────────────────────────────────────────────────
const FilterBar = ({ active, onChange }) => (
  <View style={styles.filterRow}>
    {FILTERS.map((f) => {
      const on = active === f.key;
      return (
        <TouchableOpacity
          key={f.key}
          style={[styles.chip, on && styles.chipOn]}
          onPress={() => onChange(f.key)}
          activeOpacity={0.8}
        >
          <Ionicons name={f.icon} size={14} color={on ? C.white : C.textOff} />
          <Text style={[styles.chipText, on && styles.chipTextOn]}>{f.label}</Text>
        </TouchableOpacity>
      );
    })}
  </View>
);

// ─── Post tile ────────────────────────────────────────────────────────────
const PostTile = ({ post, onPress, onMenu }) => {
  const typeCfg = FEED_TYPE_CONFIG[post.type] || FEED_TYPE_CONFIG.product_reel;
  const media = post.media?.[0];
  const video = isVideoMedia(media);
  const thumb = media?.thumbnailUrl || media?.thumbnail || (!video ? media?.url : null);
  const likeCount = post.likes?.length || 0;
  const commentCount = post.commentCount || 0;

  return (
    <TouchableOpacity style={styles.tile} onPress={onPress} activeOpacity={0.88}>
      <View style={styles.tileFrame}>
        {/* Media */}
        {thumb ? (
          <Image source={{ uri: thumb }} style={styles.tileMedia} resizeMode="cover" />
        ) : video && media?.url ? (
          <VideoPreview url={media.url} />
        ) : (
          <View style={[styles.tileMedia, styles.tilePlaceholder]}>
            <Ionicons name={typeCfg.icon} size={30} color={C.navy} />
          </View>
        )}

        {/* Bottom scrim with stats */}
        <LinearGradient
          colors={['transparent', 'rgba(10,24,51,0.78)']}
          style={styles.tileScrim}
          pointerEvents="none"
        >
          <View style={styles.tileStat}>
            <Ionicons name="heart" size={12} color={C.white} />
            <Text style={styles.tileStatText}>{formatCount(likeCount)}</Text>
          </View>
          <View style={styles.tileStat}>
            <Ionicons name="chatbubble" size={11} color={C.white} />
            <Text style={styles.tileStatText}>{formatCount(commentCount)}</Text>
          </View>
        </LinearGradient>

        {/* Type pill */}
        <View style={styles.typePill}>
          <Ionicons name={typeCfg.icon} size={10} color={C.white} />
          <Text style={styles.typePillText}>{typeCfg.label}</Text>
        </View>

        {/* Menu */}
        <TouchableOpacity
          style={styles.menuBtn}
          onPress={onMenu}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          accessibilityLabel="Post options"
        >
          <Ionicons name="ellipsis-horizontal" size={15} color={C.navy} />
        </TouchableOpacity>

        {/* Video / multi-photo indicators */}
        <View style={styles.indicators} pointerEvents="none">
          {video && (
            <View style={styles.indicator}>
              <Ionicons name="play" size={11} color={C.white} />
            </View>
          )}
          {post.media?.length > 1 && (
            <View style={styles.indicator}>
              <Ionicons name="copy-outline" size={11} color={C.white} />
            </View>
          )}
        </View>
      </View>

      <Text style={styles.tileTitle} numberOfLines={1}>
        {post.title || 'Untitled post'}
      </Text>
    </TouchableOpacity>
  );
};

// ─── Action sheet ─────────────────────────────────────────────────────────
const SheetRow = ({ icon, label, onPress, danger }) => (
  <TouchableOpacity style={styles.sheetItem} onPress={onPress} activeOpacity={0.7}>
    <View style={[styles.sheetIcon, danger && { backgroundColor: C.dangerBg }]}>
      <Ionicons name={icon} size={18} color={danger ? C.danger : C.navy} />
    </View>
    <Text style={[styles.sheetItemText, danger && { color: C.danger }]}>{label}</Text>
    {!danger && <Ionicons name="chevron-forward" size={16} color="#B4BDCB" />}
  </TouchableOpacity>
);

const PostActionSheet = ({ visible, post, onClose, onEdit, onShare, onDelete }) => (
  <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
    <TouchableOpacity style={styles.sheetBackdrop} activeOpacity={1} onPress={onClose}>
      <View style={styles.sheetCard}>
        <View style={styles.sheetHandle} />
        <Text style={styles.sheetTitle} numberOfLines={1}>
          {post?.title || 'Post options'}
        </Text>

        <SheetRow icon="create-outline" label="Edit post" onPress={onEdit} />
        <SheetRow icon="share-outline" label="Share" onPress={onShare} />
        <View style={styles.sheetDivider} />
        <SheetRow icon="trash-outline" label="Delete post" onPress={onDelete} danger />

        <TouchableOpacity style={styles.sheetCancel} onPress={onClose} activeOpacity={0.8}>
          <Text style={styles.sheetCancelText}>Cancel</Text>
        </TouchableOpacity>
      </View>
    </TouchableOpacity>
  </Modal>
);

// ─── Main screen ──────────────────────────────────────────────────────────
const MyFeedPostsScreen = () => {
  const navigation = useNavigation();
  const isFocused = useIsFocused();

  const [posts, setPosts] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [deletingId, setDeletingId] = useState(null);
  const [actionPost, setActionPost] = useState(null);
  const [filter, setFilter] = useState('all');

  const fetchPosts = useCallback(async (pageNum = 1, shouldRefresh = false) => {
    try {
      if (shouldRefresh) setRefreshing(true);
      else if (pageNum === 1) setLoading(true);
      else setLoadingMore(true);

      const res = await getMyFeedPosts({ page: pageNum, limit: 18 });
      if (res.status === 200 || res.success) {
        const data = res.data?.data;
        const newPosts = data?.posts || [];

        if (pageNum === 1) {
          setPosts(newPosts);
          setStats(data?.stats || null);
        } else {
          setPosts(prev => [...prev, ...newPosts]);
        }

        const pagination = data?.pagination || {};
        setHasMore(pageNum < pagination.totalPages);
        setPage(pageNum);
      }
    } catch (err) {
      console.error('Fetch my posts error:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
      setLoadingMore(false);
    }
  }, []);

  useEffect(() => {
    if (isFocused) fetchPosts(1);
  }, [isFocused]);

  const handleRefresh = () => fetchPosts(1, true);
  const handleLoadMore = () => {
    if (hasMore && !loadingMore && !loading) fetchPosts(page + 1);
  };

  const handleDelete = async (postId) => {
    setDeletingId(postId);
    try {
      await deleteFeedPost(postId);
      setPosts(prev => prev.filter(p => p._id !== postId));
      setStats(prev => prev ? {
        ...prev,
        totalPosts: Math.max(0, (prev.totalPosts || 1) - 1),
      } : null);
    } catch (err) {
      Alert.alert('Error', 'Failed to delete post.');
    } finally {
      setDeletingId(null);
    }
  };

  const confirmDelete = (post) => {
    setActionPost(null);
    Alert.alert('Delete Post', 'This cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => handleDelete(post._id) },
    ]);
  };

  const handleSharePost = async (post) => {
    setActionPost(null);
    try {
      await Share.share({ message: `Check out this post on CediMart: ${post.title}` });
    } catch {}
  };

  const handleEditPost = (post) => {
    setActionPost(null);
    navigation.navigate('EditFeedPost', { postId: post._id });
  };

  const handlePostPress = (post) => {
    navigation.navigate('FeedPostDetail', { postId: post._id });
  };

  // Client-side filter over the posts loaded so far
  const visiblePosts = useMemo(() => {
    if (filter === 'all') return posts;
    return posts.filter((p) => {
      const video = isVideoMedia(p.media?.[0]);
      return filter === 'video' ? video : !video;
    });
  }, [posts, filter]);

  const renderItem = ({ item }) => (
    <PostTile
      post={item}
      onPress={() => handlePostPress(item)}
      onMenu={() => setActionPost(item)}
    />
  );

  const renderListHeader = () => (
    <View style={styles.listHeader}>
      <StatsCard stats={stats} />
      {posts.length > 0 && <FilterBar active={filter} onChange={setFilter} />}
    </View>
  );

  const renderEmpty = () => {
    if (loading) return null;
    const noPostsAtAll = posts.length === 0;
    return (
      <View style={styles.empty}>
        <View style={styles.emptyIcon}>
          <Ionicons
            name={noPostsAtAll ? 'newspaper-outline' : 'search-outline'}
            size={40}
            color={C.navy}
          />
        </View>
        <Text style={styles.emptyTitle}>
          {noPostsAtAll ? 'No posts yet' : `No ${filter === 'video' ? 'videos' : 'photos'} yet`}
        </Text>
        <Text style={styles.emptySub}>
          {noPostsAtAll
            ? 'Share your first post and let shoppers discover your products.'
            : 'Try another filter, or create a new post.'}
        </Text>
        <TouchableOpacity
          style={styles.emptyBtn}
          onPress={() => navigation.navigate('CreateFeedPost')}
          activeOpacity={0.88}
        >
          <Ionicons name="add" size={18} color={C.white} />
          <Text style={styles.emptyBtnText}>Create a Post</Text>
        </TouchableOpacity>
      </View>
    );
  };

  const renderFooter = () =>
    loadingMore ? (
      <View style={styles.footerLoader}>
        <ActivityIndicator size="small" color={C.navy} />
      </View>
    ) : null;

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Fixed header */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backBtn}
          onPress={() => navigation.goBack()}
          accessibilityLabel="Go back"
        >
          <Ionicons name="arrow-back" size={20} color={C.navy} />
        </TouchableOpacity>

        <View style={styles.headerText}>
          <Text style={styles.headerTitle}>My Posts</Text>
          {stats?.totalPosts != null && (
            <Text style={styles.headerSub}>
              {stats.totalPosts} {stats.totalPosts === 1 ? 'post' : 'posts'}
            </Text>
          )}
        </View>

        <TouchableOpacity
          style={styles.newBtn}
          onPress={() => navigation.navigate('CreateFeedPost')}
          activeOpacity={0.88}
        >
          <Ionicons name="add" size={16} color={C.white} />
          <Text style={styles.newBtnText}>New</Text>
        </TouchableOpacity>
      </View>

      {loading && posts.length === 0 ? (
        <View style={styles.initialLoader}>
          <ActivityIndicator size="large" color={C.navy} />
          <Text style={styles.initialLoaderText}>Loading your posts…</Text>
        </View>
      ) : (
        <FlatList
          data={visiblePosts}
          renderItem={renderItem}
          keyExtractor={(item) => item._id}
          numColumns={COLS}
          columnWrapperStyle={styles.columnWrap}
          ListHeaderComponent={renderListHeader}
          ListEmptyComponent={renderEmpty}
          ListFooterComponent={renderFooter}
          onEndReached={handleLoadMore}
          onEndReachedThreshold={0.4}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={handleRefresh}
              tintColor={C.navy}
              colors={[C.navy]}
            />
          }
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
        />
      )}

      {deletingId && (
        <View style={styles.deletingOverlay}>
          <ActivityIndicator size="large" color={C.danger} />
        </View>
      )}

      <PostActionSheet
        visible={!!actionPost}
        post={actionPost}
        onClose={() => setActionPost(null)}
        onEdit={() => handleEditPost(actionPost)}
        onShare={() => handleSharePost(actionPost)}
        onDelete={() => confirmDelete(actionPost)}
      />
    </SafeAreaView>
  );
};

// ─── Styles ───────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.bg },

  // Header
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: H_PAD,
    paddingVertical: 10,
    gap: 12,
  },
  backBtn: {
    width: 42, height: 42, borderRadius: 21,
    borderWidth: 1, borderColor: C.border, backgroundColor: C.surface,
    justifyContent: 'center', alignItems: 'center',
  },
  headerText: { flex: 1 },
  headerTitle: { fontSize: 22, fontWeight: '800', color: C.navy, letterSpacing: -0.5 },
  headerSub: { fontSize: 12.5, color: C.textMuted, fontWeight: '500', marginTop: 1 },
  newBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    backgroundColor: C.orange,
    paddingHorizontal: 16, paddingVertical: 10, borderRadius: 999,
    shadowColor: C.orange, shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3, shadowRadius: 8, elevation: 4,
  },
  newBtnText: { color: C.white, fontSize: 13.5, fontWeight: '800' },

  // List
  listContent: { paddingBottom: 48 },
  listHeader: { paddingHorizontal: H_PAD, paddingTop: 4, paddingBottom: 14, gap: 14 },
  columnWrap: { paddingHorizontal: H_PAD, justifyContent: 'space-between' },

  // Stats card
  statsCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: C.navy,
    borderRadius: 22,
    paddingVertical: 16,
    paddingHorizontal: 6,
    shadowColor: C.navy, shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.22, shadowRadius: 16, elevation: 6,
  },
  statItem: { flex: 1, alignItems: 'center', gap: 3 },
  statIcon: {
    width: 30, height: 30, borderRadius: 15,
    backgroundColor: 'rgba(255,255,255,0.14)',
    justifyContent: 'center', alignItems: 'center', marginBottom: 3,
  },
  statValue: { fontSize: 18, fontWeight: '800', color: C.white, letterSpacing: -0.3 },
  statLabel: { fontSize: 11.5, color: 'rgba(255,255,255,0.7)', fontWeight: '500' },
  statDivider: { width: 1, height: 38, backgroundColor: 'rgba(255,255,255,0.14)' },

  // Filter chips
  filterRow: { flexDirection: 'row', gap: 8 },
  chip: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: C.elev,
    paddingHorizontal: 14, paddingVertical: 9, borderRadius: 999,
  },
  chipOn: { backgroundColor: C.navy },
  chipText: { fontSize: 13, fontWeight: '600', color: C.textOff },
  chipTextOn: { color: C.white, fontWeight: '700' },

  // Tile
  tile: { width: TILE_W, marginBottom: 18 },
  tileFrame: {
    width: TILE_W, height: TILE_H,
    borderRadius: 18, overflow: 'hidden',
    backgroundColor: C.elev,
    borderWidth: 1, borderColor: C.border,
  },
  tileMedia: { width: '100%', height: '100%' },
  tilePlaceholder: { justifyContent: 'center', alignItems: 'center', backgroundColor: C.elev },
  tileScrim: {
    position: 'absolute', left: 0, right: 0, bottom: 0,
    flexDirection: 'row', alignItems: 'flex-end', gap: 12,
    paddingHorizontal: 10, paddingTop: 28, paddingBottom: 9,
  },
  tileStat: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  tileStatText: { fontSize: 11.5, fontWeight: '700', color: C.white },
  tileTitle: {
    marginTop: 8, paddingHorizontal: 2,
    fontSize: 13, fontWeight: '600', color: C.text,
  },

  typePill: {
    position: 'absolute', top: 8, left: 8,
    flexDirection: 'row', alignItems: 'center', gap: 4,
    backgroundColor: 'rgba(15,35,71,0.78)',
    paddingHorizontal: 8, paddingVertical: 4, borderRadius: 999,
  },
  typePillText: { fontSize: 10, fontWeight: '700', color: C.white, letterSpacing: 0.2 },

  menuBtn: {
    position: 'absolute', top: 8, right: 8,
    width: 28, height: 28, borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.95)',
    justifyContent: 'center', alignItems: 'center',
  },

  indicators: { position: 'absolute', right: 8, bottom: 8, flexDirection: 'row', gap: 6 },
  indicator: {
    width: 22, height: 22, borderRadius: 11,
    backgroundColor: 'rgba(15,35,71,0.7)',
    justifyContent: 'center', alignItems: 'center',
  },

  // Action sheet
  sheetBackdrop: { flex: 1, backgroundColor: 'rgba(15,35,71,0.5)', justifyContent: 'flex-end' },
  sheetCard: {
    backgroundColor: C.surface,
    borderTopLeftRadius: 24, borderTopRightRadius: 24,
    paddingHorizontal: 20, paddingTop: 10,
    paddingBottom: Platform.OS === 'ios' ? 32 : 22,
  },
  sheetHandle: { width: 40, height: 4, borderRadius: 2, backgroundColor: C.border, alignSelf: 'center', marginBottom: 14 },
  sheetTitle: { fontSize: 14, fontWeight: '800', color: C.navy, marginBottom: 10, textAlign: 'center' },
  sheetItem: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 11 },
  sheetIcon: {
    width: 38, height: 38, borderRadius: 12,
    backgroundColor: C.elev, justifyContent: 'center', alignItems: 'center',
  },
  sheetItemText: { flex: 1, fontSize: 15, fontWeight: '600', color: C.text },
  sheetDivider: { height: 1, backgroundColor: C.border, marginVertical: 4 },
  sheetCancel: {
    marginTop: 10, backgroundColor: C.elev,
    borderRadius: 999, paddingVertical: 14, alignItems: 'center',
  },
  sheetCancelText: { fontSize: 14.5, fontWeight: '700', color: C.textOff },

  // Empty state
  empty: { alignItems: 'center', paddingVertical: 56, paddingHorizontal: 36 },
  emptyIcon: {
    width: 88, height: 88, borderRadius: 44, backgroundColor: C.elev,
    justifyContent: 'center', alignItems: 'center', marginBottom: 18,
  },
  emptyTitle: { fontSize: 18, fontWeight: '800', color: C.navy, marginBottom: 6 },
  emptySub: { fontSize: 13.5, color: C.textMuted, textAlign: 'center', lineHeight: 20, marginBottom: 22 },
  emptyBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: C.orange,
    paddingHorizontal: 22, paddingVertical: 13, borderRadius: 999,
    shadowColor: C.orange, shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.3, shadowRadius: 10, elevation: 4,
  },
  emptyBtnText: { color: C.white, fontSize: 14, fontWeight: '800' },

  // Loading
  initialLoader: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 12 },
  initialLoaderText: { fontSize: 14, color: C.textMuted, fontWeight: '500' },
  footerLoader: { paddingVertical: 20, alignItems: 'center' },
  deletingOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(255,255,255,0.85)',
    justifyContent: 'center', alignItems: 'center',
  },
});

export default MyFeedPostsScreen;