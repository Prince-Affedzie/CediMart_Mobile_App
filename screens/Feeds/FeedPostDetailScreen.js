// src/screens/feed/FeedPostDetailScreen.js
import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  ActivityIndicator,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  Dimensions,
  Alert,
  FlatList,
  Modal,
  Pressable,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute } from '@react-navigation/native';
import { useVideoPlayer, VideoView } from 'expo-video';
import {
  getPostDetail,
  toggleLike,
  toggleSave,
  addComment,
  updateComment,
  deleteComment,
  toggleCommentLike,
  reportComment,
  getReplies,
} from '../../apis/feedApi';
import { followUser } from '../../apis/userApi';
import { useAuth } from '../../context/AuthContext';

const { width, height } = Dimensions.get('window');
const MEDIA_HEIGHT = width * 0.9;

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

  purple:       '#7C3AED',

  white:        '#FFFFFF',
  black:        '#000000',
};

const FEED_TYPE_CONFIG = {
  product_reel:  { icon: 'pricetag-outline',  color: C.brand,   label: 'Product' },
  service_reel:  { icon: 'construct-outline', color: C.purple,  label: 'Service' },
  lifestyle:     { icon: 'camera-outline',    color: C.accentL, label: 'Lifestyle' },
  campus_event:  { icon: 'calendar-outline',  color: C.info,    label: 'Event' },
  campus_hack:   { icon: 'bulb-outline',      color: C.gold,    label: 'Campus Hack' },
  funny_moment:  { icon: 'happy-outline',     color: '#EC4899', label: 'Funny' },
  achievement:   { icon: 'trophy-outline',    color: C.success, label: 'Achievement' },
};

// ─── Helpers ──────────────────────────────────────────────────────────────
const formatCount = (count) => {
  if (!count && count !== 0) return '0';
  if (count >= 1000) return `${(count / 1000).toFixed(1)}k`;
  return count.toString();
};

const getTimeAgo = (date) => {
  if (!date) return '';
  const seconds = Math.floor((new Date() - new Date(date)) / 1000);
  if (seconds < 60) return 'just now';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
};

// ─── Comment Row (supports replies, edit, delete, like, report) ─────────────
const CommentRow = ({
  comment,
  currentUser,
  onReply,
  onEdit,
  onDelete,
  onLike,
  onReport,
  onLoadReplies,
  likingId,
  expandedReplies,
  isReply = false,
}) => {
  const author = comment.author || comment.user;
  const userName = author
    ? `${author.firstName || ''} ${author.lastName || ''}`.trim()
    : 'Unknown';
  const userInitial = (author?.firstName || '?').charAt(0).toUpperCase();
  const isAuthor = (author?._id && currentUser?._id && author._id === currentUser._id)
    || (comment.author === currentUser?._id);
  const replies = comment.replies || [];
  const isExpanded = expandedReplies[comment._id];

  const handleLongPress = () => {
    if (isAuthor) {
      Alert.alert('Comment Options', '', [
        { text: 'Edit', onPress: () => onEdit(comment) },
        { text: 'Delete', style: 'destructive', onPress: () => onDelete(comment) },
        { text: 'Cancel', style: 'cancel' },
      ]);
    } else {
      Alert.alert('Comment Options', '', [
        { text: 'Report', style: 'destructive', onPress: () => onReport(comment) },
        { text: 'Cancel', style: 'cancel' },
      ]);
    }
  };

  return (
    <View style={[styles.commentItem, isReply && styles.commentItemReply]}>
      <View style={[styles.commentAvatar, isReply && styles.commentAvatarReply]}>
        {author?.profileImage ? (
          <Image source={{ uri: author.profileImage }} style={styles.commentAvatarImg} />
        ) : (
          <Text style={[styles.commentAvatarText, isReply && { fontSize: 11 }]}>{userInitial}</Text>
        )}
      </View>
      <View style={styles.commentContent}>
        <TouchableOpacity
          onLongPress={handleLongPress}
          delayLongPress={400}
          activeOpacity={0.9}
        >
          <View style={[styles.commentBubble, isReply && styles.commentBubbleReply]}>
            <Text style={styles.commentUserName}>{userName}</Text>
            <Text style={styles.commentText}>{comment.text}</Text>
            {comment.isEdited && <Text style={styles.commentEdited}>edited</Text>}
          </View>
        </TouchableOpacity>

        <View style={styles.commentMetaRow}>
          <Text style={styles.commentTime}>{getTimeAgo(comment.createdAt)}</Text>
          <TouchableOpacity
            onPress={() => onLike(comment)}
            disabled={likingId === comment._id}
          >
            <Text style={[styles.commentActionText, comment.isLiked && styles.commentActionTextActive]}>
              {comment.isLiked ? 'Liked' : 'Like'}
            </Text>
          </TouchableOpacity>
          {!isReply && (
            <TouchableOpacity onPress={() => onReply(comment)}>
              <Text style={styles.commentActionText}>Reply</Text>
            </TouchableOpacity>
          )}
          {comment.likeCount > 0 && (
            <Text style={styles.commentLikeCount}>{comment.likeCount}</Text>
          )}
        </View>

        {/* Nested replies */}
        {replies.length > 0 && (
          <View style={styles.repliesWrap}>
            {replies.map((reply) => (
              <CommentRow
                key={reply._id}
                comment={reply}
                currentUser={currentUser}
                onReply={onReply}
                onEdit={onEdit}
                onDelete={onDelete}
                onLike={onLike}
                onReport={onReport}
                onLoadReplies={onLoadReplies}
                likingId={likingId}
                expandedReplies={expandedReplies}
                isReply
              />
            ))}
          </View>
        )}

        {comment.replyCount > replies.length && !isExpanded && (
          <TouchableOpacity
            onPress={() => onLoadReplies(comment)}
            style={styles.loadRepliesBtn}
          >
            <Text style={styles.loadRepliesText}>
              View {comment.replyCount - replies.length} more {comment.replyCount - replies.length === 1 ? 'reply' : 'replies'}
            </Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
};

// ─── Main Screen ─────────────────────────────────────────────────────────────
const FeedPostDetailScreen = () => {
  const navigation = useNavigation();
  const route = useRoute();
  const { postId } = route.params;
  const { user: currentUser } = useAuth();

  const [post, setPost] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Interactions
  const [isLiked, setIsLiked] = useState(false);
  const [isSaved, setIsSaved] = useState(false);
  const [isFollowing, setIsFollowing] = useState(false);
  const [likeCount, setLikeCount] = useState(0);
  const [commentText, setCommentText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [comments, setComments] = useState([]);

  // Comment interaction state
  const [replyingTo, setReplyingTo] = useState(null);
  const [editingComment, setEditingComment] = useState(null);
  const [expandedReplies, setExpandedReplies] = useState({});
  const [likingCommentId, setLikingCommentId] = useState(null);
  const commentInputRef = useRef(null);

  const typeCfg = FEED_TYPE_CONFIG[post?.type] || FEED_TYPE_CONFIG.product_reel;
  const media = post?.media?.[0];
  const isVideo = media?.type === 'video' || media?.url?.includes('playlist.m3u8');
  const isImage = media?.url && !isVideo;
  const authorName = post?.author
    ? `${post.author.firstName || ''} ${post.author.lastName || ''}`.trim()
    : 'Unknown';
  const authorInitial = (post?.author?.firstName || '?').charAt(0).toUpperCase();

  // ── Ownership check — used to hide the follow button on your own post ──
  const isOwnPost = !!post?.author?._id && !!currentUser?._id && post.author._id === currentUser._id;

  // Video player
  const player = useVideoPlayer(isVideo ? media?.url : null, p => {
    p.loop = true;
    p.muted = false;
  });

  const fetchPost = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await getPostDetail(postId);
      const data = res.data?.data;
      if (data) {
        setPost(data);
        setLikeCount(data.likes?.length || 0);
        setComments(data.comments || []);
      } else {
        setError('Post not found');
      }
    } catch (err) {
      setError('Failed to load post');
      console.error('Fetch post error:', err);
    } finally {
      setLoading(false);
    }
  }, [postId]);

  useEffect(() => { fetchPost(); }, [postId]);

  const handleLike = async () => {
    const next = !isLiked;
    setIsLiked(next);
    setLikeCount(prev => next ? prev + 1 : Math.max(0, prev - 1));
    try { await toggleLike(postId); } catch {}
  };

  const handleSave = async () => {
    setIsSaved(!isSaved);
    try { await toggleSave(postId); } catch {}
  };

  const handleFollow = async () => {
    if (!post?.author?._id) return;
    setIsFollowing(!isFollowing);
    try { await followUser(post.author._id); } catch {}
  };

  // ── Comment actions ──────────────────────────────────────────────────────

  const handleAddComment = async () => {
    const text = commentText.trim();
    if (!text || submitting) return;

    setSubmitting(true);
    try {
      if (editingComment) {
        // Update existing comment
        const res = await updateComment(editingComment._id, text);
        const updated = res.data?.data;
        if (updated) {
          setComments(prev => prev.map(c =>
            c._id === updated._id ? { ...c, ...updated, author: c.author || c.user } : c
          ));
        }
        setEditingComment(null);
      } else if (replyingTo) {
        // Add a reply to a top-level comment
        const res = await addComment(postId, text, replyingTo._id);
        const newReply = res.data?.data;
        if (newReply) {
          setComments(prev => prev.map(c => {
            if (c._id === replyingTo._id) {
              return {
                ...c,
                replyCount: (c.replyCount || 0) + 1,
                replies: [...(c.replies || []), {
                  ...newReply,
                  author: {
                    _id: currentUser?._id,
                    firstName: currentUser?.firstName,
                    lastName: currentUser?.lastName,
                    profileImage: currentUser?.profileImage,
                  },
                }],
              };
            }
            return c;
          }));
        }
        setReplyingTo(null);
      } else {
        // Add top-level comment
        const res = await addComment(postId, text);
        const newComment = res.data?.data;
        if (newComment) {
          setComments(prev => [{
            ...newComment,
            author: {
              _id: currentUser?._id,
              firstName: currentUser?.firstName,
              lastName: currentUser?.lastName,
              profileImage: currentUser?.profileImage,
            },
            text,
            createdAt: new Date().toISOString(),
          }, ...prev]);
        }
      }
      setCommentText('');
    } catch (err) {
      console.error('Submit comment error:', err);
      Alert.alert('Error', 'Failed to submit comment. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleReply = (comment) => {
    setReplyingTo(comment);
    setEditingComment(null);
    setCommentText('');
    commentInputRef.current?.focus();
  };

  const handleEdit = (comment) => {
    setEditingComment(comment);
    setReplyingTo(null);
    setCommentText(comment.text);
    commentInputRef.current?.focus();
  };

  const handleDelete = (comment) => {
    Alert.alert(
      'Delete Comment',
      'Are you sure you want to delete this comment?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteComment(comment._id);
              setComments(prev => removeCommentDeep(prev, comment._id));
            } catch (err) {
              console.error('Delete comment error:', err);
              Alert.alert('Error', 'Failed to delete comment.');
            }
          },
        },
      ]
    );
  };

  const removeCommentDeep = (list, id) => {
    return list
      .filter(c => c._id !== id)
      .map(c => c.replies
        ? { ...c, replies: removeCommentDeep(c.replies, id) }
        : c
      );
  };

  const handleLikeComment = async (comment) => {
    if (likingCommentId === comment._id) return;
    setLikingCommentId(comment._id);
    try {
      const res = await toggleCommentLike(comment._id);
      const { isLiked: nextLiked, likeCount: nextCount } = res.data?.data || {};
      setComments(prev => updateCommentDeep(prev, comment._id, {
        isLiked: nextLiked,
        likeCount: nextCount,
      }));
    } catch (err) {
      console.error('Like comment error:', err);
    } finally {
      setLikingCommentId(null);
    }
  };

  const updateCommentDeep = (list, id, patch) => {
    return list.map(c => {
      if (c._id === id) return { ...c, ...patch };
      if (c.replies?.length) {
        return { ...c, replies: updateCommentDeep(c.replies, id, patch) };
      }
      return c;
    });
  };

  const handleReport = (comment) => {
    Alert.alert('Report Comment', 'Why are you reporting this comment?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Spam', onPress: () => submitReport(comment, 'spam') },
      { text: 'Harassment', onPress: () => submitReport(comment, 'harassment') },
      { text: 'Inappropriate', onPress: () => submitReport(comment, 'inappropriate') },
    ]);
  };

  const submitReport = async (comment, reason) => {
    try {
      await reportComment(comment._id, reason);
      Alert.alert('Reported', 'Thank you for your report. We will review this comment.');
    } catch (err) {
      console.error('Report comment error:', err);
      Alert.alert('Error', 'Failed to report comment.');
    }
  };

  const handleLoadReplies = async (comment) => {
    try {
      const res = await getReplies(comment._id, { page: 1, limit: 10 });
      const replies = res.data?.data?.replies || [];
      setComments(prev => prev.map(c => c._id === comment._id ? { ...c, replies } : c));
      setExpandedReplies(prev => ({ ...prev, [comment._id]: true }));
    } catch (err) {
      console.error('Load replies error:', err);
    }
  };

  const handleProductPress = () => {
    if (post?.linkedProduct) {
      navigation.navigate('ProductDetail', { productId: post.linkedProduct._id });
    }
  };

  // ── Render states ────────────────────────────────────────────────────────

  if (loading) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <View style={styles.header}>
          <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
            <Ionicons name="arrow-back" size={22} color={C.t1} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Post</Text>
          <View style={{ width: 40 }} />
        </View>
        <View style={styles.loaderContainer}>
          <ActivityIndicator size="large" color={C.brand} />
        </View>
      </SafeAreaView>
    );
  }

  if (error || !post) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <View style={styles.header}>
          <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
            <Ionicons name="arrow-back" size={22} color={C.t1} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Post</Text>
          <View style={{ width: 40 }} />
        </View>
        <View style={styles.errorContainer}>
          <Ionicons name="alert-circle-outline" size={48} color={C.t3} />
          <Text style={styles.errorText}>{error || 'Post not found'}</Text>
          <TouchableOpacity style={styles.retryBtn} onPress={fetchPost}>
            <Text style={styles.retryBtnText}>Retry</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.flex}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 0}
      >
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
            <Ionicons name="arrow-back" size={22} color={C.t1} />
          </TouchableOpacity>
          <View style={[styles.typeBadge, { backgroundColor: typeCfg.color + '18' }]}>
            <Ionicons name={typeCfg.icon} size={12} color={typeCfg.color} />
            <Text style={[styles.typeBadgeText, { color: typeCfg.color }]}>{typeCfg.label}</Text>
          </View>
          <TouchableOpacity style={styles.headerAction} onPress={handleSave}>
            <Ionicons name={isSaved ? 'bookmark' : 'bookmark-outline'} size={20} color={isSaved ? C.gold : C.t1} />
          </TouchableOpacity>
        </View>

        <ScrollView
          style={styles.flex}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Media */}
          {isVideo ? (
            <View style={styles.mediaWrap}>
              <VideoView
                style={styles.mediaFull}
                player={player}
                contentFit="contain"
                nativeControls={true}
              />
            </View>
          ) : isImage ? (
            <Image source={{ uri: media.url }} style={styles.mediaFull} resizeMode="contain" />
          ) : null}

          {/* Content */}
          <View style={styles.contentSection}>
            {/* Author Row — hides Follow button when it's your own post */}
            <View style={styles.authorRow}>
              <TouchableOpacity style={styles.authorInfo} activeOpacity={0.7}>
                <View style={styles.authorAvatar}>
                  {post.author?.profileImage ? (
                    <Image source={{ uri: post.author.profileImage }} style={styles.authorAvatarImg} />
                  ) : (
                    <Text style={styles.authorAvatarText}>{authorInitial}</Text>
                  )}
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.authorName}>{authorName}</Text>
                  <Text style={styles.postMeta}>
                    {getTimeAgo(post.createdAt)}
                    {post.campus !== 'ALL' ? ` · ${post.campus}` : ''}
                  </Text>
                </View>
              </TouchableOpacity>
              {isOwnPost ? (
                <View style={styles.ownerBadge}>
                  <Ionicons name="person-circle-outline" size={13} color={C.brand} />
                  <Text style={styles.ownerBadgeText}>You</Text>
                </View>
              ) : (
                <TouchableOpacity
                  style={[styles.followBtn, isFollowing && styles.followBtnActive]}
                  onPress={handleFollow}
                  activeOpacity={0.85}
                >
                  <Text style={[styles.followBtnText, isFollowing && styles.followBtnTextActive]}>
                    {isFollowing ? 'Following' : 'Follow'}
                  </Text>
                </TouchableOpacity>
              )}
            </View>

            {/* Title */}
            <Text style={styles.title}>{post.title}</Text>

            {/* Description */}
            {post.description ? (
              <Text style={styles.description}>{post.description}</Text>
            ) : null}

            {/* Linked Product */}
            {post.linkedProduct && (
              <TouchableOpacity style={styles.linkedProduct} onPress={handleProductPress} activeOpacity={0.85}>
                <View style={styles.linkedProductTop}>
                  <Ionicons name="pricetag-outline" size={14} color={C.brand} />
                  <Text style={styles.linkedProductLabel}>Linked Product</Text>
                </View>
                <View style={styles.linkedProductContent}>
                  {post.linkedProduct.images?.[0] ? (
                    <Image source={{ uri: post.linkedProduct.images[0] }} style={styles.productImg} />
                  ) : (
                    <View style={[styles.productImg, styles.productImgPlaceholder]}>
                      <Ionicons name="image-outline" size={18} color={C.t3} />
                    </View>
                  )}
                  <View style={{ flex: 1 }}>
                    <Text style={styles.productName} numberOfLines={2}>{post.linkedProduct.name}</Text>
                    <Text style={styles.productPrice}>GH₵ {Number(post.linkedProduct.price).toFixed(2)}</Text>
                  </View>
                  <Ionicons name="chevron-forward" size={18} color={C.t3} />
                </View>
              </TouchableOpacity>
            )}

            {/* Actions */}
            <View style={styles.actionsRow}>
              <TouchableOpacity style={styles.actionBtn} onPress={handleLike}>
                <Ionicons name={isLiked ? 'heart' : 'heart-outline'} size={22} color={isLiked ? C.danger : C.t2} />
                <Text style={[styles.actionText, isLiked && { color: C.danger }]}>{formatCount(likeCount)}</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.actionBtn}>
                <Ionicons name="chatbubble-outline" size={20} color={C.t2} />
                <Text style={styles.actionText}>{formatCount(comments.length)}</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.actionBtn}>
                <Ionicons name="share-outline" size={20} color={C.t2} />
              </TouchableOpacity>
              <TouchableOpacity style={styles.actionBtn} onPress={handleSave}>
                <Ionicons name={isSaved ? 'bookmark' : 'bookmark-outline'} size={20} color={isSaved ? C.gold : C.t2} />
              </TouchableOpacity>
            </View>
          </View>

          {/* Comments Section */}
          <View style={styles.commentsSection}>
            <Text style={styles.commentsTitle}>
              Comments ({comments.length})
            </Text>

            {comments.length === 0 ? (
              <View style={styles.noComments}>
                <Ionicons name="chatbubble-outline" size={32} color={C.t3} />
                <Text style={styles.noCommentsText}>No comments yet. Be the first!</Text>
              </View>
            ) : (
              comments.map((comment, index) => (
                <CommentRow
                  key={comment._id || index}
                  comment={comment}
                  currentUser={currentUser}
                  onReply={handleReply}
                  onEdit={handleEdit}
                  onDelete={handleDelete}
                  onLike={handleLikeComment}
                  onReport={handleReport}
                  onLoadReplies={handleLoadReplies}
                  likingId={likingCommentId}
                  expandedReplies={expandedReplies}
                />
              ))
            )}
          </View>

          <View style={{ height: 100 }} />
        </ScrollView>

        {/* Reply / Edit indicator */}
        {(replyingTo || editingComment) && (
          <View style={styles.replyIndicator}>
            <View style={styles.replyIndicatorLeft}>
              <Ionicons
                name={editingComment ? 'pencil-outline' : 'arrow-undo-outline'}
                size={14}
                color={C.brand}
              />
              <Text style={styles.replyIndicatorText} numberOfLines={1}>
                {editingComment
                  ? 'Editing comment...'
                  : `Replying to ${replyingTo.author?.firstName || replyingTo.user?.firstName || 'User'}`}
              </Text>
            </View>
            <TouchableOpacity
              onPress={() => {
                setReplyingTo(null);
                setEditingComment(null);
                setCommentText('');
              }}
            >
              <Ionicons name="close" size={16} color={C.t3} />
            </TouchableOpacity>
          </View>
        )}

        {/* Comment Input */}
        <View style={styles.inputBar}>
          <View style={styles.inputRow}>
            <TextInput
              ref={commentInputRef}
              style={styles.input}
              placeholder={
                editingComment
                  ? 'Edit your comment...'
                  : replyingTo
                    ? `Reply to ${replyingTo.author?.firstName || replyingTo.user?.firstName || 'User'}...`
                    : 'Add a comment...'
              }
              placeholderTextColor={C.t3}
              value={commentText}
              onChangeText={setCommentText}
              maxLength={1000}
              multiline
              returnKeyType="send"
              onSubmitEditing={handleAddComment}
            />
            <TouchableOpacity
              style={[styles.sendBtn, (!commentText.trim() || submitting) && styles.sendBtnDisabled]}
              onPress={handleAddComment}
              disabled={!commentText.trim() || submitting}
              activeOpacity={0.7}
            >
              {submitting ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <Ionicons name="send" size={16} color="#fff" />
              )}
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

// ─── Styles ───────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.surface },
  flex: { flex: 1 },
  scrollContent: { paddingBottom: 20 },

  // Header
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 8, paddingVertical: 10, backgroundColor: C.surface,
    borderBottomWidth: 1, borderBottomColor: C.border,
  },
  backBtn: { width: 40, height: 40, borderRadius: 20, justifyContent: 'center', alignItems: 'center' },
  headerTitle: { fontSize: 16, fontWeight: '700', color: C.t1 },
  headerAction: { width: 40, height: 40, borderRadius: 20, justifyContent: 'center', alignItems: 'center' },
  typeBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 10 },
  typeBadgeText: { fontSize: 11, fontWeight: '700' },

  // Media
  mediaWrap: { width: '100%', height: MEDIA_HEIGHT, backgroundColor: '#000' },
  mediaFull: { width: '100%', height: '100%' },

  // Content
  contentSection: { padding: 16, borderBottomWidth: 1, borderBottomColor: C.border },

  // Author
  authorRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 },
  authorInfo: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
  authorAvatar: {
    width: 40, height: 40, borderRadius: 20, backgroundColor: C.brandBg,
    justifyContent: 'center', alignItems: 'center', overflow: 'hidden',
  },
  authorAvatarImg: { width: '100%', height: '100%' },
  authorAvatarText: { fontSize: 16, fontWeight: '700', color: C.brand },
  authorName: { fontSize: 14, fontWeight: '700', color: C.t1 },
  postMeta: { fontSize: 11.5, color: C.t3, marginTop: 2 },
  followBtn: {
    backgroundColor: C.brand, paddingHorizontal: 16, paddingVertical: 8,
    borderRadius: 18,
  },
  followBtnActive: { backgroundColor: C.brandBg, borderWidth: 1, borderColor: C.brand },
  followBtnText: { color: '#fff', fontSize: 12.5, fontWeight: '700' },
  followBtnTextActive: { color: C.brand },

  // Own-post badge (replaces Follow button on your own posts)
  ownerBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    backgroundColor: C.brandBg, paddingHorizontal: 10, paddingVertical: 6,
    borderRadius: 12, borderWidth: 1, borderColor: C.brandBorder,
  },
  ownerBadgeText: { fontSize: 11.5, fontWeight: '700', color: C.brand },

  // Title & Description
  title: { fontSize: 18, fontWeight: '800', color: C.t1, lineHeight: 25, marginBottom: 8 },
  description: { fontSize: 14.5, color: C.t2, lineHeight: 22 },

  // Linked Product
  linkedProduct: {
    backgroundColor: C.brandBg, borderRadius: 14, padding: 12, marginTop: 16,
    borderWidth: 1, borderColor: C.brandBorder,
  },
  linkedProductTop: { flexDirection: 'row', alignItems: 'center', gap: 5, marginBottom: 10 },
  linkedProductLabel: { fontSize: 11, fontWeight: '700', color: C.brand, textTransform: 'uppercase', letterSpacing: 0.5 },
  linkedProductContent: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  productImg: { width: 48, height: 48, borderRadius: 10, backgroundColor: C.elev },
  productImgPlaceholder: { justifyContent: 'center', alignItems: 'center' },
  productName: { fontSize: 13.5, fontWeight: '600', color: C.t1 },
  productPrice: { fontSize: 14, fontWeight: '800', color: C.brand, marginTop: 3 },

  // Actions
  actionsRow: { flexDirection: 'row', alignItems: 'center', gap: 20, marginTop: 18, paddingTop: 14, borderTopWidth: 1, borderTopColor: C.border },
  actionBtn: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  actionText: { fontSize: 13, fontWeight: '600', color: C.t2 },

  // Comments
  commentsSection: { paddingHorizontal: 16, paddingTop: 20 },
  commentsTitle: { fontSize: 16, fontWeight: '800', color: C.t1, marginBottom: 16 },
  noComments: { alignItems: 'center', paddingVertical: 30, gap: 8 },
  noCommentsText: { fontSize: 13.5, color: C.t3 },

  commentItem: { flexDirection: 'row', gap: 10, marginBottom: 16 },
  commentItemReply: { marginBottom: 8 },
  commentAvatar: {
    width: 32, height: 32, borderRadius: 16, backgroundColor: C.brandBg,
    justifyContent: 'center', alignItems: 'center', overflow: 'hidden', flexShrink: 0, marginTop: 2,
  },
  commentAvatarReply: { width: 26, height: 26, borderRadius: 13 },
  commentAvatarImg: { width: '100%', height: '100%' },
  commentAvatarText: { fontSize: 13, fontWeight: '700', color: C.brand },
  commentContent: { flex: 1 },
  commentBubble: { backgroundColor: C.elev, borderRadius: 14, borderTopLeftRadius: 4, padding: 10, paddingHorizontal: 12 },
  commentBubbleReply: { backgroundColor: C.brandBg },
  commentUserName: { fontSize: 12, fontWeight: '700', color: C.brand, marginBottom: 3 },
  commentText: { fontSize: 13.5, color: C.t1, lineHeight: 19 },
  commentEdited: { fontSize: 10, color: C.t3, marginTop: 3, fontStyle: 'italic' },
  commentTime: { fontSize: 11, color: C.t3 },

  commentMetaRow: {
    flexDirection: 'row', alignItems: 'center', gap: 14,
    marginTop: 4, paddingLeft: 4, flexWrap: 'wrap',
  },
  commentActionText: { fontSize: 11, fontWeight: '600', color: C.t2 },
  commentActionTextActive: { color: C.brand },
  commentLikeCount: { fontSize: 10, color: C.t3 },

  repliesWrap: { marginTop: 8, paddingLeft: 8, gap: 6 },
  loadRepliesBtn: { marginTop: 8, paddingLeft: 4 },
  loadRepliesText: { fontSize: 11, color: C.brand, fontWeight: '600' },

  // Reply indicator
  replyIndicator: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingVertical: 8,
    backgroundColor: C.brandBg,
    borderTopWidth: 1, borderTopColor: C.border,
  },
  replyIndicatorLeft: { flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 },
  replyIndicatorText: { fontSize: 12.5, color: C.brand, fontWeight: '600', flex: 1 },

  // Input
  inputBar: {
    paddingHorizontal: 12, paddingVertical: 8,
    borderTopWidth: 1, borderTopColor: C.border,
    backgroundColor: C.surface, paddingBottom: Platform.OS === 'ios' ? 28 : 8,
    marginBottom:28,
  },
  inputRow: {
    flexDirection: 'row', alignItems: 'flex-end', gap: 8,
    backgroundColor: C.elev, borderRadius: 24, paddingHorizontal: 14, paddingVertical: 6,
  },
  input: { flex: 1, fontSize: 14, color: C.t1, maxHeight: 100, paddingVertical: 8 },
  sendBtn: {
    width: 36, height: 36, borderRadius: 18, backgroundColor: C.brand,
    justifyContent: 'center', alignItems: 'center', flexShrink: 0, marginBottom: 2,
  },
  sendBtnDisabled: { backgroundColor: 'rgba(15,35,71,0.3)' },

  // Loaders & Errors
  loaderContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  errorContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 40, gap: 12 },
  errorText: { fontSize: 15, color: C.t3, textAlign: 'center' },
  retryBtn: { backgroundColor: C.brand, paddingHorizontal: 24, paddingVertical: 10, borderRadius: 20 },
  retryBtnText: { color: '#fff', fontSize: 14, fontWeight: '700' },
});

export default FeedPostDetailScreen;