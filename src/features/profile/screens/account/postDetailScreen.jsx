import React, { useState, useEffect, useCallback } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import {
  View,
  Text,
  StyleSheet,
  Image,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  FlatList,
  Dimensions,
  Modal,
  Alert,
  TextInput,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/Ionicons';
import { getCurrentUser } from '../../../../utils/authHelper';
import { useProfileViewModel } from '../../profileViewModel';
import { getHikeById } from '../../../../data/remote/repositories/hikeRepository';
import { formatDateTime } from '../../../../utils/dateHelper';
import { getVisibilityIcon, sortCommentsByDate } from '../../../../utils/hikeHelper';
import firestore from '@react-native-firebase/firestore';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');
const COVER_WIDTH = (SCREEN_WIDTH - 48) * 0.6;
const GALLERY_WIDTH = (SCREEN_WIDTH - 48) * 0.4;
const GALLERY_ITEM_SIZE = GALLERY_WIDTH;

const PostDetailScreen = ({ route, navigation }) => {
  const { hike } = route.params || {};
  const [hikeData, setHikeData] = useState(hike);
  const [hikeUser, setHikeUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showImageModal, setShowImageModal] = useState(false);
  const [selectedImageIndex, setSelectedImageIndex] = useState(0);
  const [showLikesModal, setShowLikesModal] = useState(false);
  const [likesUsers, setLikesUsers] = useState([]);
  const [comments, setComments] = useState([]);
  const [commentText, setCommentText] = useState('');
  const [loadingLikes, setLoadingLikes] = useState(false);
  const [isLiked, setIsLiked] = useState(false);
  const [submittingComment, setSubmittingComment] = useState(false);
  const [followingUserIds, setFollowingUserIds] = useState(new Set());
  const [currentUserData, setCurrentUserData] = useState(null);

  const currentUser = getCurrentUser();
  const { getUserData, toggleLikeHike, addHikeComment, removeHikeComment, fetchFollowing, enrichCommentsWithUsers, enrichLikesWithUsers } = useProfileViewModel();

  useEffect(() => {
    if (hike?.id) {
      loadHikeData();
      loadCurrentUserData();
      loadFollowingUsers();
    }
  }, [hike?.id]);

  const loadCurrentUserData = async () => {
    if (!currentUser?.uid) return;
    getUserData(currentUser.uid).then(userData => {
      setCurrentUserData(userData);
    }).catch(() => {});
  };

  const loadFollowingUsers = async () => {
    if (!currentUser?.uid) return;
    fetchFollowing(currentUser.uid).then(following => {
      const followingSet = new Set(following.map(f => f.userId || f.id));
      setFollowingUserIds(followingSet);
    }).catch(() => {});
  };

  const loadHikeData = async () => {
    if (!hike) return;
    
    setLoading(true);
    try {
      const allMedia = [];
      if (hike.coverImage) {
        allMedia.push({ type: 'image', uri: hike.coverImage, tags: [] });
      }
      if (hike.gallery && hike.gallery.length > 0) {
        allMedia.push(...hike.gallery);
      }
      
      setHikeData({ ...hike, allMedia });
      
      if (currentUser?.uid) {
        const liked = hike.likes?.includes(currentUser.uid) || false;
        setIsLiked(liked);
      }
      
      setLoading(false);
      
      const [user, commentsWithUsers] = await Promise.all([
        getUserData(hike.userId).catch(() => null),
        hike.comments && hike.comments.length > 0 
          ? enrichCommentsWithUsers(hike.comments).catch(() => [])
          : Promise.resolve([])
      ]);
      
      if (user) {
        setHikeUser(user);
      }
      
      if (commentsWithUsers.length > 0) {
        setComments(sortCommentsByDate(commentsWithUsers));
      }
    } catch (error) {
      setLoading(false);
    }
  };

  const loadLikesUsers = async () => {
    if (!hikeData?.likes || hikeData.likes.length === 0) return;
    
    setLoadingLikes(true);
    try {
      const users = await enrichLikesWithUsers(hikeData.likes, followingUserIds);
      setLikesUsers(users);
    } catch (error) {
      Alert.alert('Error', 'Failed to load likes');
    } finally {
      setLoadingLikes(false);
    }
  };

  const handleImagePress = (index) => {
    setSelectedImageIndex(index);
    setShowImageModal(true);
  };

  const handleLikesPress = () => {
    if (hikeData?.likes && hikeData.likes.length > 0) {
      loadLikesUsers();
      setShowLikesModal(true);
    }
  };

  const handleLikeToggle = async () => {
    if (!currentUser?.uid || !hikeData?.id) return;
    
    try {
      await toggleLikeHike(hikeData.id, currentUser.uid);
      
      setTimeout(async () => {
        try {
          const updatedHike = await getHikeById(hikeData.id);
          if (updatedHike) {
            const allMedia = [];
            if (updatedHike.coverImage) {
              allMedia.push({ type: 'image', uri: updatedHike.coverImage, tags: [] });
            }
            if (updatedHike.gallery && updatedHike.gallery.length > 0) {
              allMedia.push(...updatedHike.gallery);
            }
            
            setHikeData({ ...updatedHike, allMedia });
            
            if (currentUser?.uid) {
              const liked = updatedHike.likes?.includes(currentUser.uid) || false;
              setIsLiked(liked);
            }
          }
        } catch (error) {
        }
      }, 300);
    } catch (error) {
    }
  };

  const handleDeleteComment = async (comment) => {
    if (!hikeData?.id || !comment) return;
    
    Alert.alert(
      'Delete Comment',
      'Are you sure you want to delete this comment?',
      [
        {
          text: 'Cancel',
          style: 'cancel',
        },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              const result = await removeHikeComment(hikeData.id, comment);
              
              if (result?.hike) {
                if (result.hike.comments && result.hike.comments.length > 0) {
                  const commentsWithUsers = await enrichCommentsWithUsers(result.hike.comments);
                  setComments(sortCommentsByDate(commentsWithUsers));
                } else {
                  setComments([]);
                }
                setHikeData(prev => ({
                  ...prev,
                  comments: result.hike.comments || [],
                }));
              }
            } catch (error) {
              Alert.alert('Error', 'Failed to delete comment');
            }
          },
        },
      ]
    );
  };

  const handleSubmitComment = async () => {
    if (!commentText.trim() || !currentUser?.uid || !hikeData?.id || submittingComment) return;
    
    const commentContent = commentText.trim();
    setSubmittingComment(true);
    
    try {
      setCommentText('');
      
      await addHikeComment(hikeData.id, currentUser.uid, commentContent);
      
      setTimeout(async () => {
        try {
          const updatedHike = await getHikeById(hikeData.id);
          if (updatedHike) {
            const allMedia = [];
            if (updatedHike.coverImage) {
              allMedia.push({ type: 'image', uri: updatedHike.coverImage, tags: [] });
            }
            if (updatedHike.gallery && updatedHike.gallery.length > 0) {
              allMedia.push(...updatedHike.gallery);
            }
            
            setHikeData({ ...updatedHike, allMedia });
            
            if (updatedHike.comments && updatedHike.comments.length > 0) {
              const commentsWithUsers = await enrichCommentsWithUsers(updatedHike.comments);
              setComments(sortCommentsByDate(commentsWithUsers));
            } else {
              setComments([]);
            }
          }
        } catch (error) {
        }
      }, 500);
    } catch (error) {
      setCommentText(commentContent);
    } finally {
      setSubmittingComment(false);
    }
  };


  const renderImageModal = () => {
    if (!hikeData?.allMedia || hikeData.allMedia.length === 0) return null;

    const currentImage = hikeData.allMedia[selectedImageIndex];

    return (
      <Modal
        visible={showImageModal}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setShowImageModal(false)}
      >
        <View style={styles.imageModalContainer}>
          <TouchableOpacity
            style={styles.imageModalCloseButton}
            onPress={() => setShowImageModal(false)}
          >
            <Icon name="close" size={28} color="#FFFFFF" />
          </TouchableOpacity>
          
          <FlatList
            data={hikeData.allMedia}
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            initialScrollIndex={selectedImageIndex}
            getItemLayout={(data, index) => ({
              length: SCREEN_WIDTH,
              offset: SCREEN_WIDTH * index,
              index,
            })}
            onMomentumScrollEnd={(e) => {
              const index = Math.round(e.nativeEvent.contentOffset.x / SCREEN_WIDTH);
              setSelectedImageIndex(index);
            }}
            renderItem={({ item, index }) => (
              <View style={styles.imageModalItem}>
                {item.type === 'image' ? (
                  <Image
                    source={{ uri: item.uri }}
                    style={styles.imageModalImage}
                    resizeMode="contain"
                  />
                ) : (
                  <View style={styles.imageModalVideo}>
                    <Icon name="film" size={40} color="#FFFFFF" />
                  </View>
                )}
                {item.tags && item.tags.length > 0 && (
                  <View style={styles.imageModalTags}>
                    {item.tags.map((tag, tagIndex) => (
                      <View key={tagIndex} style={styles.imageModalTag}>
                        <Text style={styles.imageModalTagText}>#{tag}</Text>
                      </View>
                    ))}
                  </View>
                )}
              </View>
            )}
            keyExtractor={(item, index) => `image-${index}`}
          />
          
          <View style={styles.imageModalIndicator}>
            <Text style={styles.imageModalIndicatorText}>
              {selectedImageIndex + 1} / {hikeData.allMedia.length}
            </Text>
          </View>
        </View>
      </Modal>
    );
  };

  const renderLikesModal = () => {
    return (
      <Modal
        visible={showLikesModal}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setShowLikesModal(false)}
      >
        <View style={styles.likesModalContainer}>
          <View style={styles.likesModalContent}>
            <View style={styles.likesModalHeader}>
              <Text style={styles.likesModalTitle}>Likes</Text>
              <TouchableOpacity
                onPress={() => setShowLikesModal(false)}
                style={styles.likesModalCloseButton}
              >
                <Icon name="close" size={24} color="#000000" />
              </TouchableOpacity>
            </View>
            
            {loadingLikes ? (
              <View style={styles.likesModalLoading}>
                <ActivityIndicator size="large" color="#000000" />
              </View>
            ) : (
              <FlatList
                data={likesUsers}
                keyExtractor={(item, index) => `like-${item?.id || index}`}
                renderItem={({ item }) => (
                  <TouchableOpacity
                    style={styles.likesModalItem}
                    activeOpacity={0.7}
                    onPress={() => {
                      const userId = item?.id || item?.userId;
                      if (userId) {
                        const currentUser = getCurrentUser();
                        if (userId !== currentUser?.uid) {
                          navigation.navigate('Profile', { userId });
                        } else {
                          navigation.navigate('Profile', { userId: undefined });
                        }
                        setShowLikesModal(false);
                      }
                    }}
                  >
                    {item?.photoUrl ? (
                      <Image
                        source={{ uri: item.photoUrl }}
                        style={styles.likesModalAvatar}
                      />
                    ) : (
                      <View style={styles.likesModalAvatarPlaceholder}>
                        <Icon name="person" size={20} color="#999" />
                      </View>
                    )}
                    <View style={styles.likesModalUserInfo}>
                      <Text style={styles.likesModalUserName}>
                        {item?.displayName || 'Unknown User'}
                      </Text>
                      {item?.username && (
                        <Text style={styles.likesModalUserUsername}>
                          @{item.username}
                        </Text>
                      )}
                    </View>
                  </TouchableOpacity>
                )}
                ListEmptyComponent={
                  <View style={styles.likesModalEmpty}>
                    <Text style={styles.likesModalEmptyText}>No likes yet</Text>
                  </View>
                }
              />
            )}
          </View>
        </View>
      </Modal>
    );
  };

  if (loading || !hikeData) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#000000" />
        </View>
      </SafeAreaView>
    );
  }

  const likesCount = hikeData.likes?.length || 0;
  const commentsCount = hikeData.comments?.length || 0;
  const gallery = hikeData.gallery || [];
  const hasGallery = gallery.length > 0;
  const galleryCount = gallery.length;
  const showMoreBadge = galleryCount > 3;
  const displayCount = Math.min(galleryCount, 3);
  const displayGallery = gallery.slice(0, displayCount);
  const remainingCount = galleryCount - 3;
  const allMedia = hikeData.allMedia || [];
  const hasMedia = allMedia.length > 0;

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.headerButton}
          onPress={() => navigation.goBack()}
        >
          <Icon name="arrow-back" size={24} color="#000000" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Post</Text>
        <View style={styles.headerButton} />
      </View>

      <View style={styles.contentWrapper}>
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
        <View style={styles.postHeader}>
          <TouchableOpacity
            style={styles.postUserInfo}
            activeOpacity={0.7}
            onPress={() => {
              if (hikeData.userId) {
                const currentUser = getCurrentUser();
                if (hikeData.userId !== currentUser?.uid) {
                  navigation.navigate('Profile', { userId: hikeData.userId });
                } else {
                  navigation.navigate('Profile', { userId: undefined });
                }
              }
            }}
          >
            {hikeUser?.photoUrl ? (
              <Image
                source={{ uri: hikeUser.photoUrl }}
                style={styles.postAvatar}
              />
            ) : (
              <View style={styles.postAvatarPlaceholder}>
                <Icon name="person" size={20} color="#999" />
              </View>
            )}
            <View style={styles.postUserDetails}>
              <Text style={styles.postUserName}>
                {hikeUser?.displayName || 'Unknown User'}
              </Text>
              <View style={styles.postTimeRow}>
                <View style={styles.postTimeContainer}>
                  {hikeData.createdAt && (
                    <>
                <Text style={styles.postTimeText}>
                  {formatDateTime(hikeData.createdAt)}
                </Text>
                      {(() => {
                        if (!hikeData.updatedAt || !hikeData.createdAt) return null;
                        
                        try {
                          const updatedDate = hikeData.updatedAt.toDate ? hikeData.updatedAt.toDate() : new Date(hikeData.updatedAt);
                          const createdDate = hikeData.createdAt.toDate ? hikeData.createdAt.toDate() : new Date(hikeData.createdAt);
                          
                          if (!updatedDate || !createdDate || isNaN(updatedDate.getTime()) || isNaN(createdDate.getTime())) {
                            return null;
                          }
                          
                          const timeDiff = Math.abs(updatedDate.getTime() - createdDate.getTime());
                          const threshold = 5000;
                          
                          if (timeDiff > threshold) {
                            return (
                              <>
                                <Text style={styles.postTimeSeparator}> · </Text>
                                <Text style={styles.postEditTimeText}>
                                  Edited {formatDateTime(hikeData.updatedAt)}
                                </Text>
                              </>
                            );
                          }
                        } catch (error) {
                          return null;
                        }
                        return null;
                      })()}
                    </>
                  )}
                </View>
                {hikeData.visibility && (
                  <View style={styles.postVisibilityContainer}>
                    <Icon
                      name={getVisibilityIcon(hikeData.visibility)}
                      size={12}
                      color="#65676B"
                    />
                  </View>
                )}
              </View>
            </View>
          </TouchableOpacity>
        </View>

        {hikeData.title && (
          <Text style={styles.postTitle}>{hikeData.title}</Text>
        )}

        {hikeData.description && (
          <Text style={styles.postDescription}>{hikeData.description}</Text>
        )}

        {hikeData.tags && hikeData.tags.length > 0 && (
          <View style={styles.postTags}>
            {hikeData.tags.map((tag, index) => (
              <View key={index} style={styles.tagChip}>
                <Text style={styles.tagChipText}>#{tag}</Text>
              </View>
            ))}
          </View>
        )}

        <View style={styles.postMetrics}>
          {hikeData.distance > 0 && (
            <View style={styles.postMetric}>
              <Icon name="walk-outline" size={16} color="#6B6B6B" />
              <Text style={styles.postMetricText}>
                {hikeData.distance.toFixed(2)} km
              </Text>
            </View>
          )}
          {hikeData.duration && (
            <View style={styles.postMetric}>
              <Icon name="time-outline" size={16} color="#6B6B6B" />
              <Text style={styles.postMetricText}>{hikeData.duration}</Text>
            </View>
          )}
          {hikeData.difficulty && (
            <View style={styles.postMetric}>
              <Icon name="flag-outline" size={16} color="#6B6B6B" />
              <Text style={styles.postMetricText}>{hikeData.difficulty}</Text>
            </View>
          )}
        </View>

        {hikeData.coverImage && (
          <View style={[
            styles.postMedia,
            !hasGallery && styles.postMediaNoGallery
          ]}>
            <View style={[
              styles.postMediaCover,
              !hasGallery && styles.postMediaCoverFull
            ]}>
              <TouchableOpacity
                onPress={() => {
                  const coverIndex = allMedia.findIndex(m => m.uri === hikeData.coverImage);
                  handleImagePress(coverIndex >= 0 ? coverIndex : 0);
                }}
                activeOpacity={0.9}
              >
                <Image
                  source={{ uri: hikeData.coverImage }}
                  style={styles.postMediaImage}
                  resizeMode="cover"
                />
              </TouchableOpacity>
            </View>

            {hasGallery && (
              <View style={[
                styles.postMediaGallery,
                galleryCount === 1 && styles.postMediaGallerySingle,
                galleryCount === 2 && styles.postMediaGalleryDouble
              ]}>
                {displayGallery.map((item, index) => {
                  const itemHeight = galleryCount === 1 
                    ? 250 
                    : galleryCount === 2 
                      ? (250 - 4) / 2 
                      : (250 - 8) / 3;
                  
                  const mediaIndex = allMedia.findIndex(m => 
                    (item.type === 'image' && m.uri === item.uri) ||
                    (item.type === 'video' && m.uri === item.uri)
                  );
                  
                  return (
                    <TouchableOpacity
                      key={index}
                      style={[styles.postMediaGalleryItem, { height: itemHeight }]}
                      onPress={() => handleImagePress(mediaIndex >= 0 ? mediaIndex : index + 1)}
                      activeOpacity={0.9}
                    >
                      {item.type === 'image' ? (
                        <Image
                          source={{ uri: item.uri }}
                          style={styles.postMediaGalleryImage}
                          resizeMode="cover"
                        />
                      ) : (
                        <View style={styles.postMediaGalleryVideo}>
                          <Icon name="film" size={16} color="#999" />
                        </View>
                      )}
                      {item.tags && item.tags.length > 0 && (
                        <View style={styles.galleryTagBadge}>
                          <Icon name="pricetag" size={8} color="#FFFFFF" />
                          <Text style={styles.galleryTagText}>{item.tags.length}</Text>
                        </View>
                      )}
                      {showMoreBadge && index === 2 && (
                        <View style={styles.galleryMoreBadge}>
                          <Text style={styles.galleryMoreText}>+{remainingCount}</Text>
                        </View>
                      )}
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}
          </View>
        )}

        <View style={styles.postSocial}>
          <View style={styles.postSocialItem}>
            <TouchableOpacity
              onPress={handleLikeToggle}
              activeOpacity={0.7}
              style={styles.postSocialIconButton}
            >
              <Icon 
                name={isLiked ? "heart" : "heart-outline"} 
                size={20} 
                color={isLiked ? "#EF4444" : "#000000"} 
              />
            </TouchableOpacity>
            {likesCount > 0 ? (
              <TouchableOpacity
                onPress={handleLikesPress}
                activeOpacity={0.7}
                style={styles.postSocialTextButton}
              >
                <Text style={[styles.postSocialText, isLiked && styles.postSocialTextLiked]}>
                  {likesCount}
                </Text>
              </TouchableOpacity>
            ) : (
              <Text style={[styles.postSocialText, isLiked && styles.postSocialTextLiked]}>
                {likesCount}
              </Text>
            )}
          </View>
          <View style={styles.postSocialItem}>
            <Icon name="chatbubble-outline" size={20} color="#000000" />
            <Text style={styles.postSocialText}>{commentsCount}</Text>
          </View>
        </View>

        <View style={styles.commentsSection}>
          <Text style={styles.commentsSectionTitle}>Comments</Text>
          {comments.length > 0 ? (
            <View style={styles.commentsList}>
              {comments.map((comment, index) => {
                const isOwnComment = comment.userId === currentUser?.uid;
                return (
                  <View key={index} style={styles.commentItem}>
                    <TouchableOpacity
                      activeOpacity={0.7}
                      onPress={() => {
                        if (comment.userId) {
                          const currentUser = getCurrentUser();
                          if (comment.userId !== currentUser?.uid) {
                            navigation.navigate('Profile', { userId: comment.userId });
                          } else {
                            navigation.navigate('Profile', { userId: undefined });
                          }
                        }
                      }}
                    >
                    {comment.user?.photoUrl ? (
                      <Image
                        source={{ uri: comment.user.photoUrl }}
                        style={styles.commentAvatar}
                      />
                    ) : (
                      <View style={styles.commentAvatarPlaceholder}>
                        <Icon name="person" size={16} color="#999" />
                      </View>
                    )}
                    </TouchableOpacity>
                    <View style={styles.commentContent}>
                      <View style={styles.commentHeader}>
                        <TouchableOpacity
                          style={styles.commentHeaderLeft}
                          activeOpacity={0.7}
                          onPress={() => {
                            if (comment.userId) {
                              const currentUser = getCurrentUser();
                              if (comment.userId !== currentUser?.uid) {
                                navigation.navigate('Profile', { userId: comment.userId });
                              } else {
                                navigation.navigate('Profile', { userId: undefined });
                              }
                            }
                          }}
                        >
                          <Text style={styles.commentUserName}>
                            {comment.user?.displayName || 'Unknown User'}
                          </Text>
                          {comment.createdAt && (
                            <Text style={styles.commentTime}>
                              {formatDateTime(comment.createdAt)}
                            </Text>
                          )}
                        </TouchableOpacity>
                        {isOwnComment && (
                          <TouchableOpacity
                            style={styles.commentDeleteButton}
                            onPress={() => handleDeleteComment(comment)}
                            activeOpacity={0.7}
                          >
                            <Icon name="trash-outline" size={16} color="#EF4444" />
                          </TouchableOpacity>
                        )}
                      </View>
                      <Text style={styles.commentText}>{comment.content}</Text>
                    </View>
                  </View>
                );
              })}
            </View>
          ) : (
            <View style={styles.commentsEmpty}>
              <Text style={styles.commentsEmptyText}>No comments yet</Text>
            </View>
          )}
        </View>
      </ScrollView>

      {currentUser && (
        <View style={styles.commentInputContainerSticky}>
          {currentUserData?.photoUrl ? (
            <Image
              source={{ uri: currentUserData.photoUrl }}
              style={styles.commentInputAvatar}
            />
          ) : (
            <View style={styles.commentInputAvatarPlaceholder}>
              <Icon name="person" size={16} color="#999" />
            </View>
          )}
          <TextInput
            style={styles.commentInput}
            placeholder="Write a comment..."
            placeholderTextColor="#999"
            value={commentText}
            onChangeText={setCommentText}
            multiline
            maxLength={500}
          />
          <TouchableOpacity
            style={[
              styles.commentSubmitButton,
              (!commentText.trim() || submittingComment) && styles.commentSubmitButtonDisabled
            ]}
            onPress={handleSubmitComment}
            disabled={!commentText.trim() || submittingComment}
            activeOpacity={0.7}
          >
            {submittingComment ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Icon name="send" size={18} color="#FFFFFF" />
            )}
          </TouchableOpacity>
        </View>
      )}
      </View>

      {renderImageModal()}
      {renderLikesModal()}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  headerButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#000000',
    letterSpacing: -0.5,
  },
  contentWrapper: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 20,
  },
  postHeader: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 12,
  },
  postUserInfo: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  postAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    marginRight: 10,
  },
  postAvatarPlaceholder: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#E4E6EB',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  postUserDetails: {
    flex: 1,
  },
  postUserName: {
    fontSize: 15,
    fontWeight: '600',
    color: '#050505',
    marginBottom: 2,
    letterSpacing: -0.2,
  },
  postTimeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  postTimeContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  postTimeText: {
    fontSize: 13,
    color: '#65676B',
    letterSpacing: -0.1,
  },
  postTimeSeparator: {
    fontSize: 13,
    color: '#65676B',
    marginHorizontal: 2,
  },
  postEditTimeText: {
    fontSize: 13,
    color: '#65676B',
    letterSpacing: -0.1,
  },
  postVisibilityContainer: {
    marginLeft: 2,
  },
  postTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#050505',
    paddingHorizontal: 16,
    marginBottom: 8,
    letterSpacing: -0.3,
  },
  postDescription: {
    fontSize: 15,
    color: '#050505',
    lineHeight: 22,
    paddingHorizontal: 16,
    marginBottom: 12,
    letterSpacing: -0.2,
  },
  postTags: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    paddingHorizontal: 16,
    marginBottom: 12,
  },
  tagChip: {
    backgroundColor: '#F5F5F5',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  tagChipText: {
    fontSize: 12,
    color: '#6B6B6B',
    fontWeight: '500',
  },
  postMetrics: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 16,
    paddingHorizontal: 16,
    marginBottom: 16,
  },
  postMetric: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  postMetricText: {
    fontSize: 14,
    color: '#6B6B6B',
    letterSpacing: -0.1,
  },
  postMedia: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    gap: 8,
    alignItems: 'stretch',
    marginBottom: 16,
  },
  postMediaNoGallery: {
    gap: 0,
  },
  postMediaCover: {
    width: COVER_WIDTH,
    flexShrink: 0,
  },
  postMediaCoverFull: {
    width: '100%',
  },
  postMediaImage: {
    width: '100%',
    height: 250,
    backgroundColor: '#F5F5F5',
    borderRadius: 8,
  },
  postMediaVideo: {
    width: '100%',
    height: 250,
    backgroundColor: '#F5F5F5',
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  postMediaGallery: {
    width: GALLERY_WIDTH,
    flexDirection: 'column',
    gap: 4,
    justifyContent: 'flex-start',
  },
  postMediaGallerySingle: {
    justifyContent: 'center',
  },
  postMediaGalleryDouble: {
    justifyContent: 'flex-start',
  },
  postMediaGalleryItem: {
    width: GALLERY_ITEM_SIZE,
    position: 'relative',
    backgroundColor: '#F5F5F5',
    borderRadius: 6,
    overflow: 'hidden',
  },
  postMediaGalleryImage: {
    width: '100%',
    height: '100%',
  },
  postMediaGalleryVideo: {
    width: '100%',
    height: '100%',
    backgroundColor: '#F5F5F5',
    justifyContent: 'center',
    alignItems: 'center',
  },
  galleryMoreBadge: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  galleryMoreText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  galleryTagBadge: {
    position: 'absolute',
    bottom: 3,
    right: 3,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    borderRadius: 4,
    paddingHorizontal: 4,
    paddingVertical: 2,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  galleryTagText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '700',
  },
  postSocial: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6',
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  postSocialItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  postSocialIconButton: {
    padding: 4,
  },
  postSocialTextButton: {
    padding: 4,
  },
  postSocialText: {
    fontSize: 15,
    color: '#000000',
    fontWeight: '500',
  },
  postSocialTextLiked: {
    color: '#EF4444',
  },
  postSocialLinkText: {
    fontSize: 13,
    color: '#65676B',
    fontWeight: '500',
  },
  commentsSection: {
    paddingHorizontal: 16,
    paddingTop: 16,
  },
  commentsSectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#000000',
    marginBottom: 12,
  },
  commentsList: {
    gap: 16,
  },
  commentItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  commentAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
  },
  commentAvatarPlaceholder: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#E4E6EB',
    justifyContent: 'center',
    alignItems: 'center',
  },
  commentContent: {
    flex: 1,
  },
  commentHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  commentHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
  },
  commentUserName: {
    fontSize: 14,
    fontWeight: '600',
    color: '#050505',
  },
  commentText: {
    fontSize: 14,
    color: '#050505',
    lineHeight: 20,
  },
  commentTime: {
    fontSize: 12,
    color: '#65676B',
  },
  commentDeleteButton: {
    padding: 4,
    marginLeft: 8,
  },
  commentsEmpty: {
    paddingVertical: 40,
    alignItems: 'center',
  },
  commentsEmptyText: {
    fontSize: 14,
    color: '#999',
  },
  commentInputContainer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 10,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6',
    marginTop: 12,
  },
  commentInputContainerSticky: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
    paddingBottom: 12,
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6',
    backgroundColor: '#FFFFFF',
  },
  commentInputAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
  },
  commentInputAvatarPlaceholder: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#E4E6EB',
    justifyContent: 'center',
    alignItems: 'center',
  },
  commentInput: {
    flex: 1,
    minHeight: 36,
    maxHeight: 100,
    backgroundColor: '#F5F5F5',
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 8,
    fontSize: 14,
    color: '#050505',
    textAlignVertical: 'top',
  },
  commentSubmitButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#000000',
    justifyContent: 'center',
    alignItems: 'center',
  },
  commentSubmitButtonDisabled: {
    backgroundColor: '#E4E6EB',
    opacity: 0.6,
  },
  imageModalContainer: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.95)',
  },
  imageModalCloseButton: {
    position: 'absolute',
    top: 50,
    right: 20,
    zIndex: 1000,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  imageModalItem: {
    width: SCREEN_WIDTH,
    height: SCREEN_HEIGHT,
    justifyContent: 'center',
    alignItems: 'center',
  },
  imageModalImage: {
    width: SCREEN_WIDTH,
    height: SCREEN_HEIGHT,
  },
  imageModalVideo: {
    width: SCREEN_WIDTH,
    height: SCREEN_HEIGHT,
    justifyContent: 'center',
    alignItems: 'center',
  },
  imageModalTags: {
    position: 'absolute',
    bottom: 100,
    left: 20,
    right: 20,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  imageModalTag: {
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  imageModalTagText: {
    fontSize: 14,
    color: '#000000',
    fontWeight: '500',
  },
  imageModalIndicator: {
    position: 'absolute',
    bottom: 50,
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  imageModalIndicatorText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  likesModalContainer: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  likesModalContent: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: SCREEN_HEIGHT * 0.7,
  },
  likesModalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  likesModalTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#000000',
  },
  likesModalCloseButton: {
    width: 32,
    height: 32,
    justifyContent: 'center',
    alignItems: 'center',
  },
  likesModalLoading: {
    paddingVertical: 40,
    alignItems: 'center',
  },
  likesModalItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 12,
    gap: 12,
  },
  likesModalAvatar: {
    width: 50,
    height: 50,
    borderRadius: 25,
  },
  likesModalAvatarPlaceholder: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: '#E4E6EB',
    justifyContent: 'center',
    alignItems: 'center',
  },
  likesModalUserInfo: {
    flex: 1,
  },
  likesModalUserName: {
    fontSize: 15,
    fontWeight: '600',
    color: '#050505',
    marginBottom: 2,
  },
  likesModalUserUsername: {
    fontSize: 13,
    color: '#65676B',
  },
  likesModalEmpty: {
    paddingVertical: 40,
    alignItems: 'center',
  },
  likesModalEmptyText: {
    fontSize: 14,
    color: '#999',
  },
});

export default PostDetailScreen;

