import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Image,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  RefreshControl,
  FlatList,
  Dimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/Ionicons';
import { useNavigation } from '@react-navigation/native';
import { getCurrentUser } from '../../../utils/authHelper';
import { useSocialViewModel } from '../socialViewModel';
import { formatDateTime } from '../../../utils/dateHelper';
import { getVisibilityIcon } from '../../../utils/hikeHelper';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const COVER_WIDTH = (SCREEN_WIDTH - 48) * 0.6;
const GALLERY_WIDTH = (SCREEN_WIDTH - 48) * 0.4;
const GALLERY_ITEM_SIZE = GALLERY_WIDTH;

const SocialScreen = () => {
  const navigation = useNavigation();
  const currentUser = getCurrentUser();
  const [hikes, setHikes] = useState([]);
  const [refreshing, setRefreshing] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [userCache, setUserCache] = useState({});
  const [unreadCount, setUnreadCount] = useState(0);

  const { fetchFollowingHikes, getUserData, subscribeToUnreadCount } = useSocialViewModel();

  useEffect(() => {
    loadHikes();
  }, []);

  useEffect(() => {
    if (!currentUser?.uid) {
      setUnreadCount(0);
      return;
    }

    const unsubscribe = subscribeToUnreadCount(currentUser.uid, (count) => {
      setUnreadCount(count);
    });

    return () => {
      unsubscribe();
    };
  }, [currentUser?.uid, subscribeToUnreadCount]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadHikes();
    setRefreshing(false);
  }, []);

  const loadHikes = async () => {
    if (!currentUser?.uid) {
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    try {
      const followingHikes = await fetchFollowingHikes(currentUser.uid);
      setHikes(followingHikes);

      const uniqueUserIds = [...new Set(followingHikes.map(hike => hike.userId).filter(Boolean))];
      const missingUserIds = uniqueUserIds.filter(userId => !userCache[userId]);

      if (missingUserIds.length > 0) {
        Promise.all(
          missingUserIds.map(userId =>
            getUserData(userId)
              .then(user => ({ userId, user }))
              .catch(() => ({ userId, user: null }))
          )
        ).then(userResults => {
          setUserCache(prevCache => {
            const newUserCache = { ...prevCache };
            userResults.forEach(({ userId, user }) => {
              if (user) {
                newUserCache[userId] = user;
              }
            });
            return newUserCache;
          });
        }).catch(() => {});
      }
    } catch (error) {
    } finally {
      setIsLoading(false);
    }
  };

  const renderHikeCard = (hike) => {
    const likesCount = hike.likes?.length || 0;
    const commentsCount = hike.comments?.length || 0;
    const gallery = hike.gallery || [];
    const hasGallery = gallery.length > 0;
    const galleryCount = gallery.length;
    const showMoreBadge = galleryCount > 3;
    const displayCount = Math.min(galleryCount, 3);
    const displayGallery = gallery.slice(0, displayCount);
    const remainingCount = galleryCount - 3;
    const hikeUser = userCache[hike.userId] || null;

    return (
      <View style={styles.hikeCard}>
        <View style={styles.hikeCardHeader}>
          <TouchableOpacity
            style={styles.hikeCardUserInfo}
            activeOpacity={0.7}
            onPress={() => {
              if (hike.userId) {
                const currentUser = getCurrentUser();
                if (hike.userId !== currentUser?.uid) {
                  navigation.navigate('Profile', { userId: hike.userId });
                } else {
                  navigation.navigate('Profile', { userId: undefined });
                }
              }
            }}
          >
            {hikeUser?.photoUrl ? (
              <Image
                source={{ uri: hikeUser.photoUrl }}
                style={styles.hikeCardAvatar}
              />
            ) : (
              <View style={styles.hikeCardAvatarPlaceholder}>
                <Icon name="person" size={20} color="#999" />
              </View>
            )}
            <View style={styles.hikeCardUserDetails}>
              <Text style={styles.hikeCardUserName} numberOfLines={1}>
                {hikeUser?.displayName || 'Unknown User'}
              </Text>
              <View style={styles.hikeCardTimeRow}>
                <View style={styles.hikeCardTimeContainer}>
                  {hike.createdAt && (
                    <>
                      <Text style={styles.hikeCardTimeText}>
                        {formatDateTime(hike.createdAt)}
                      </Text>
                      {(() => {
                        if (!hike.updatedAt || !hike.createdAt) return null;

                        try {
                          const updatedDate = hike.updatedAt.toDate ? hike.updatedAt.toDate() : new Date(hike.updatedAt);
                          const createdDate = hike.createdAt.toDate ? hike.createdAt.toDate() : new Date(hike.createdAt);

                          if (!updatedDate || !createdDate || isNaN(updatedDate.getTime()) || isNaN(createdDate.getTime())) {
                            return null;
                          }

                          const timeDiff = Math.abs(updatedDate.getTime() - createdDate.getTime());
                          const threshold = 5000;

                          if (timeDiff > threshold) {
                            return (
                              <>
                                <Text style={styles.hikeCardTimeSeparator}> · </Text>
                                <Text style={styles.hikeCardEditTimeText}>
                                  Edited {formatDateTime(hike.updatedAt)}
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
                {hike.visibility && (
                  <View style={styles.hikeCardVisibilityContainer}>
                    <Icon
                      name={getVisibilityIcon(hike.visibility)}
                      size={12}
                      color="#65676B"
                    />
                  </View>
                )}
              </View>
            </View>
          </TouchableOpacity>
        </View>

        <TouchableOpacity
          style={styles.hikeCardContent}
          activeOpacity={0.9}
          onPress={() => navigation.navigate('PostDetail', { hike })}
        >
          {hike.title && (
            <Text style={styles.hikeCardTitle} numberOfLines={2}>
              {hike.title}
            </Text>
          )}
          {hike.description && (
            <Text style={styles.hikeCardDescription} numberOfLines={3}>
              {hike.description}
            </Text>
          )}

          {hike.tags && hike.tags.length > 0 && (
            <View style={styles.hikeCardTags}>
              {hike.tags.map((tag, index) => (
                <View key={index} style={styles.tagChip}>
                  <Text style={styles.tagChipText}>#{tag}</Text>
                </View>
              ))}
            </View>
          )}

          <View style={styles.hikeCardMetrics}>
            {hike.distance > 0 && (
              <View style={styles.hikeCardMetric}>
                <Icon name="walk-outline" size={13} color="#6B6B6B" />
                <Text style={styles.hikeCardMetricText}>
                  {hike.distance.toFixed(2)} km
                </Text>
              </View>
            )}
            {hike.duration && (
              <View style={styles.hikeCardMetric}>
                <Icon name="time-outline" size={13} color="#6B6B6B" />
                <Text style={styles.hikeCardMetricText}>{hike.duration}</Text>
              </View>
            )}
            {hike.difficulty && (
              <View style={styles.hikeCardMetric}>
                <Icon name="flag-outline" size={13} color="#6B6B6B" />
                <Text style={styles.hikeCardMetricText}>{hike.difficulty}</Text>
              </View>
            )}
          </View>
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.hikeCardMedia,
            !hasGallery && styles.hikeCardMediaNoGallery
          ]}
          activeOpacity={0.9}
          onPress={() => navigation.navigate('PostDetail', { hike })}
        >
          <View style={[
            styles.hikeCardCover,
            !hasGallery && styles.hikeCardCoverFull
          ]}>
            {hike.coverImage ? (
              <Image
                source={{ uri: hike.coverImage }}
                style={styles.hikeCardImage}
                resizeMode="cover"
              />
            ) : (
              <View style={styles.hikeCardImagePlaceholder}>
                <Icon name="image-outline" size={40} color="#999" />
              </View>
            )}
          </View>

          {hasGallery && (
            <View style={[
              styles.hikeCardGallery,
              galleryCount === 1 && styles.hikeCardGallerySingle,
              galleryCount === 2 && styles.hikeCardGalleryDouble
            ]}>
              {displayGallery.map((item, index) => {
                const itemHeight = galleryCount === 1
                  ? 250
                  : galleryCount === 2
                    ? (250 - 4) / 2
                    : (250 - 8) / 3;

                return (
                  <View key={index} style={[styles.galleryItem, { height: itemHeight }]}>
                    {item.type === 'image' ? (
                      <Image
                        source={{ uri: item.uri }}
                        style={styles.galleryImage}
                        resizeMode="cover"
                      />
                    ) : (
                      <View style={styles.galleryVideo}>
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
                  </View>
                );
              })}
            </View>
          )}
        </TouchableOpacity>

        <View style={styles.hikeCardContent}>
          <View style={styles.hikeCardFooter}>
            <TouchableOpacity
              style={styles.hikeCardSocial}
              activeOpacity={0.7}
              onPress={() => navigation.navigate('PostDetail', { hike })}
            >
              <View style={styles.hikeCardSocialItem}>
                <Icon name="heart-outline" size={16} color="#000000" />
                <Text style={styles.hikeCardSocialText}>{likesCount}</Text>
              </View>
              <View style={styles.hikeCardSocialItem}>
                <Icon name="chatbubble-outline" size={16} color="#000000" />
                <Text style={styles.hikeCardSocialText}>{commentsCount}</Text>
              </View>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    );
  };

  if (isLoading) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.headerButton}
            onPress={() => navigation.navigate('Search')}
          >
            <Icon name="search-outline" size={24} color="#000000" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Explore</Text>
          <TouchableOpacity
            style={styles.headerButton}
            onPress={() => navigation.navigate('Notifications')}
          >
            <View style={styles.notificationButtonContainer}>
            <Icon name="notifications-outline" size={24} color="#000000" />
              {unreadCount > 0 && (
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>
                    {unreadCount > 99 ? '99+' : unreadCount}
                  </Text>
                </View>
              )}
            </View>
          </TouchableOpacity>
        </View>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#000000" />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.headerButton}
          onPress={() => navigation.navigate('Search')}
        >
          <Icon name="search-outline" size={24} color="#000000" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Explore</Text>
        <TouchableOpacity
          style={styles.headerButton}
          onPress={() => navigation.navigate('Notifications')}
        >
            <View style={styles.notificationButtonContainer}>
          <Icon name="notifications-outline" size={24} color="#000000" />
              {unreadCount > 0 && (
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>
                    {unreadCount > 99 ? '99+' : unreadCount}
                  </Text>
                </View>
              )}
            </View>
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={['#000000']}
            tintColor="#000000"
          />
        }
      >
        <View style={styles.hikesSection}>
          <FlatList
            data={hikes}
            keyExtractor={(item) => item.id}
            scrollEnabled={false}
            renderItem={({ item, index }) => (
              <View style={[
                styles.hikeCardWrapper,
                index === hikes.length - 1 && styles.hikeCardLast
              ]}>
                {renderHikeCard(item)}
              </View>
            )}
            ListEmptyComponent={
              <View style={styles.emptyContainer}>
                <Icon name="trail-sign-outline" size={50} color="#CCC" />
                <Text style={styles.emptyText}>No hikes from people you follow</Text>
              </View>
            }
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

export default SocialScreen;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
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
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 20,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  hikesSection: {
    backgroundColor: '#FFFFFF',
  },
  hikeCardWrapper: {
    marginBottom: 12,
  },
  hikeCardLast: {
    marginBottom: 0,
  },
  hikeCard: {
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
    paddingBottom: 16,
  },
  hikeCardHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 12,
  },
  hikeCardUserInfo: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    flex: 1,
  },
  hikeCardAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    marginRight: 10,
  },
  hikeCardAvatarPlaceholder: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#E4E6EB',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  hikeCardUserDetails: {
    flex: 1,
  },
  hikeCardUserName: {
    fontSize: 15,
    fontWeight: '600',
    color: '#050505',
    marginBottom: 2,
    letterSpacing: -0.2,
  },
  hikeCardTimeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  hikeCardTimeContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  hikeCardTimeText: {
    fontSize: 13,
    color: '#65676B',
    letterSpacing: -0.1,
  },
  hikeCardTimeSeparator: {
    fontSize: 13,
    color: '#65676B',
    marginHorizontal: 2,
  },
  hikeCardEditTimeText: {
    fontSize: 13,
    color: '#65676B',
    letterSpacing: -0.1,
  },
  hikeCardVisibilityContainer: {
    marginLeft: 2,
  },
  hikeCardContent: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 8,
  },
  hikeCardTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: '#050505',
    letterSpacing: -0.2,
    marginBottom: 6,
    lineHeight: 20,
  },
  hikeCardDescription: {
    fontSize: 15,
    color: '#050505',
    lineHeight: 20,
    letterSpacing: -0.2,
    marginBottom: 10,
  },
  hikeCardTags: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 10,
    marginTop: 4,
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
  hikeCardMetrics: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 6,
  },
  hikeCardMetric: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  hikeCardMetricText: {
    fontSize: 13,
    color: '#6B6B6B',
    letterSpacing: -0.1,
  },
  hikeCardMedia: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    gap: 8,
    alignItems: 'stretch',
  },
  hikeCardMediaNoGallery: {
    gap: 0,
  },
  hikeCardCover: {
    width: COVER_WIDTH,
    flexShrink: 0,
  },
  hikeCardCoverFull: {
    width: '100%',
  },
  hikeCardImage: {
    width: '100%',
    height: 250,
    backgroundColor: '#F5F5F5',
    borderRadius: 8,
  },
  hikeCardImagePlaceholder: {
    width: '100%',
    height: 250,
    backgroundColor: '#F5F5F5',
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  hikeCardGallery: {
    width: GALLERY_WIDTH,
    flexDirection: 'column',
    gap: 4,
    justifyContent: 'flex-start',
  },
  hikeCardGallerySingle: {
    justifyContent: 'center',
  },
  hikeCardGalleryDouble: {
    justifyContent: 'flex-start',
  },
  galleryItem: {
    width: GALLERY_ITEM_SIZE,
    position: 'relative',
    backgroundColor: '#F5F5F5',
    borderRadius: 6,
    overflow: 'hidden',
  },
  galleryImage: {
    width: '100%',
    height: '100%',
  },
  galleryVideo: {
    width: '100%',
    height: '100%',
    backgroundColor: '#F5F5F5',
    justifyContent: 'center',
    alignItems: 'center',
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
  hikeCardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 6,
  },
  hikeCardSocial: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  hikeCardSocialItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  hikeCardSocialText: {
    fontSize: 13,
    color: '#000000',
    letterSpacing: -0.1,
    fontWeight: '500',
  },
  emptyContainer: {
    paddingVertical: 60,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyText: {
    fontSize: 14,
    color: '#999',
    marginTop: 12,
  },
  notificationButtonContainer: {
    position: 'relative',
    width: 24,
    height: 24,
  },
  badge: {
    position: 'absolute',
    top: -4,
    right: -8,
    backgroundColor: '#EF4444',
    borderRadius: 10,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 5,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  badgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '700',
    lineHeight: 12,
  },
});
