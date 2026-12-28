// src/screens/feed/SavedPostsScreen.js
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
  Dimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useNavigation, useIsFocused } from '@react-navigation/native';
import { useVideoPlayer, VideoView } from 'expo-video';
import { getSavedPosts, toggleSave } from '../../apis/feedApi';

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
  orange:    '#EA580C',
  text:      '#14213D',
  textOff:   '#4B5A75',
  textMuted: '#7D8797',
  white:     '#FFFFFF',
};

const FEED_TYPE_CONFIG = {
  product_reel: { icon: 'pricetag-outline',  label: 'Product' },
  service_reel: { icon: 'construct-outline', label: 'Service' },
  lifestyle:    { icon: 'camera-outline',    label: 'Lifestyle' },
  campus_event: { icon: 'calendar-outline',  label: 'Event' },
  campus_hack:  { icon: 'bulb-outline',      label: 'Hack' },
  funny_moment: { icon: 'happy-outline',     label: 'Funny' },
  achievement:  { icon: 'trophy-outline',    label: 'Win' },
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

const getTimeAgo = (date) => {
  if (!date) return '';
  const seconds = Math.floor((new Date() - new Date(date)) / 1000);
  if (seconds < 60) return 'now';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d`;
  return new Date(date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
};

const isVideoMedia = (media) =>
  media?.type === 'video' || media?.url?.includes('playlist.m3u8');

// ─── Video preview (only used when a video has no thumbnail) ───────────────
// Its own component, so the hook runs at the top level of a component.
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

// ─── Saved tile ───────────────────────────────────────────────────────────
const SavedTile = ({ post, onPress, onRemove }) => {
  const typeCfg = FEED_TYPE_CONFIG[post.type] || FEED_TYPE_CONFIG.product_reel;
  const media = post.media?.[0];
  const video = isVideoMedia(media);
  const thumb = media?.thumbnailUrl || media?.thumbnail || (!video ? media?.url : null);
  const likeCount = post.likes?.length || 0;

  const authorName = post.author
    ? `${post.author.firstName || ''} ${post.author.lastName || ''}`.trim() ||
      post.author.storeName || post.author.name || ''
    : '';
  const posted = getTimeAgo(post.createdAt);
  const byline = [authorName, posted].filter(Boolean).join(' · ');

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

        {/* Bottom scrim with likes */}
        <LinearGradient
          colors={['transparent', 'rgba(10,24,51,0.78)']}
          style={styles.tileScrim}
          pointerEvents="none"
        >
          <Ionicons name="heart" size={12} color={C.white} />
          <Text style={styles.tileStatText}>{formatCount(likeCount)}</Text>
        </LinearGradient>

        {/* Type pill */}
        <View style={styles.typePill}>
          <Ionicons name={typeCfg.icon} size={10} color={C.white} />
          <Text style={styles.typePillText}>{typeCfg.label}</Text>
        </View>

        {/* Unsave */}
        <TouchableOpacity
          style={styles.saveBtn}
          onPress={() => onRemove(post)}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          accessibilityLabel="Remove from saved"
        >
          <Ionicons name="bookmark" size={15} color={C.navy} />
        </TouchableOpacity>

        {/* Video indicator */}
        {video && (
          <View style={styles.videoBadge} pointerEvents="none">
            <Ionicons name="play" size={11} color={C.white} />
          </View>
        )}
      </View>

      <Text style={styles.tileTitle} numberOfLines={1}>
        {post.title || 'Untitled post'}
      </Text>
      {!!byline && (
        <Text style={styles.tileByline} numberOfLines={1}>{byline}</Text>
      )}
    </TouchableOpacity>
  );
};

// ─── Main screen ──────────────────────────────────────────────────────────
const SavedPostsScreen = () => {
  const navigation = useNavigation();
  const isFocused = useIsFocused();

  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [total, setTotal] = useState(0);
  const [filter, setFilter] = useState('all');

  const fetchSavedPosts = useCallback(async (pageNum = 1, shouldRefresh = false) => {
    try {
      if (shouldRefresh) setRefreshing(true);
      else if (pageNum === 1) setLoading(true);
      else setLoadingMore(true);

      const res = await getSavedPosts({ page: pageNum, limit: 20 });
      const data = res.data?.data;
      const newPosts = data?.posts || [];

      if (pageNum === 1) {
        setPosts(newPosts);
      } else {
        setPosts(prev => [...prev, ...newPosts]);
      }

      setTotal(data?.total || 0);
      setHasMore(data?.hasMore ?? (pageNum * 20 < (data?.total || 0)));
      setPage(pageNum);
    } catch (err) {
      console.error('Fetch saved posts error:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
      setLoadingMore(false);
    }
  }, []);

  useEffect(() => {
    if (isFocused) fetchSavedPosts(1);
  }, [isFocused]);

  const handleRefresh = () => fetchSavedPosts(1, true);
  const handleLoadMore = () => {
    if (hasMore && !loadingMore && !loading) fetchSavedPosts(page + 1);
  };

  const handleRemove = async (post) => {
    try {
      await toggleSave(post._id);
      setPosts(prev => prev.filter(p => p._id !== post._id));
      setTotal(prev => Math.max(0, prev - 1));
    } catch (err) {
      console.error('Remove saved post error:', err);
    }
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
    <SavedTile
      post={item}
      onPress={() => handlePostPress(item)}
      onRemove={handleRemove}
    />
  );

  const renderListHeader = () =>
    posts.length > 0 ? (
      <View style={styles.listHeader}>
        <FilterBar active={filter} onChange={setFilter} />
      </View>
    ) : null;

  const renderEmpty = () => {
    if (loading) return null;
    const nothingSaved = posts.length === 0;
    return (
      <View style={styles.empty}>
        <View style={styles.emptyIcon}>
          <Ionicons
            name={nothingSaved ? 'bookmark-outline' : 'search-outline'}
            size={40}
            color={C.navy}
          />
        </View>
        <Text style={styles.emptyTitle}>
          {nothingSaved ? 'No saved posts' : `No ${filter === 'video' ? 'videos' : 'photos'} saved`}
        </Text>
        <Text style={styles.emptySub}>
          {nothingSaved
            ? "Posts you save will show up here, so you can find them again easily."
            : 'Try another filter to see the rest of your saved posts.'}
        </Text>
        {nothingSaved && (
          <TouchableOpacity
            style={styles.emptyBtn}
            onPress={() => navigation.navigate('Feeds')}
            activeOpacity={0.88}
          >
            <Ionicons name="compass-outline" size={17} color={C.white} />
            <Text style={styles.emptyBtnText}>Browse the Feed</Text>
          </TouchableOpacity>
        )}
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
          <Text style={styles.headerTitle}>Saved Posts</Text>
          {total > 0 && (
            <Text style={styles.headerSub}>
              {total} {total === 1 ? 'post' : 'posts'} saved
            </Text>
          )}
        </View>
      </View>

      {loading && posts.length === 0 ? (
        <View style={styles.initialLoader}>
          <ActivityIndicator size="large" color={C.navy} />
          <Text style={styles.initialLoaderText}>Loading saved posts…</Text>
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

  // List
  listContent: { paddingBottom: 48 },
  listHeader: { paddingHorizontal: H_PAD, paddingTop: 4, paddingBottom: 14 },
  columnWrap: { paddingHorizontal: H_PAD, justifyContent: 'space-between' },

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
    flexDirection: 'row', alignItems: 'flex-end', gap: 4,
    paddingHorizontal: 10, paddingTop: 28, paddingBottom: 9,
  },
  tileStatText: { fontSize: 11.5, fontWeight: '700', color: C.white },
  tileTitle: {
    marginTop: 8, paddingHorizontal: 2,
    fontSize: 13, fontWeight: '600', color: C.text,
  },
  tileByline: {
    marginTop: 2, paddingHorizontal: 2,
    fontSize: 11.5, color: C.textMuted,
  },

  typePill: {
    position: 'absolute', top: 8, left: 8,
    flexDirection: 'row', alignItems: 'center', gap: 4,
    backgroundColor: 'rgba(15,35,71,0.78)',
    paddingHorizontal: 8, paddingVertical: 4, borderRadius: 999,
  },
  typePillText: { fontSize: 10, fontWeight: '700', color: C.white, letterSpacing: 0.2 },

  saveBtn: {
    position: 'absolute', top: 8, right: 8,
    width: 28, height: 28, borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.95)',
    justifyContent: 'center', alignItems: 'center',
  },

  videoBadge: {
    position: 'absolute', right: 8, bottom: 8,
    width: 22, height: 22, borderRadius: 11,
    backgroundColor: 'rgba(15,35,71,0.7)',
    justifyContent: 'center', alignItems: 'center',
  },

  // Empty state
  empty: { alignItems: 'center', paddingVertical: 56, paddingHorizontal: 36 },
  emptyIcon: {
    width: 88, height: 88, borderRadius: 44, backgroundColor: C.elev,
    justifyContent: 'center', alignItems: 'center', marginBottom: 18,
  },
  emptyTitle: { fontSize: 18, fontWeight: '800', color: C.navy, marginBottom: 6 },
  emptySub: { fontSize: 13.5, color: C.textMuted, textAlign: 'center', lineHeight: 20 },
  emptyBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: C.orange, marginTop: 22,
    paddingHorizontal: 22, paddingVertical: 13, borderRadius: 999,
    shadowColor: C.orange, shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.3, shadowRadius: 10, elevation: 4,
  },
  emptyBtnText: { color: C.white, fontSize: 14, fontWeight: '800' },

  // Loading
  initialLoader: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 12 },
  initialLoaderText: { fontSize: 14, color: C.textMuted, fontWeight: '500' },
  footerLoader: { paddingVertical: 20, alignItems: 'center' },
});

export default SavedPostsScreen;