import React, { useState, useCallback, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  TouchableOpacity,
  FlatList,
  ActivityIndicator,
  Image,
  Dimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/Ionicons';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { useSocialViewModel } from '../socialViewModel';
import { getCurrentUserId } from '../../../utils/authHelper';
import { formatDateTime } from '../../../utils/dateHelper';
import { getVisibilityIcon } from '../../../utils/hikeHelper';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const availableWidth = SCREEN_WIDTH - 32 - 8;
const COVER_WIDTH = availableWidth * 0.6;
const GALLERY_WIDTH = availableWidth * 0.4;
const GALLERY_ITEM_SIZE = GALLERY_WIDTH;

const SearchScreen = () => {
  const navigation = useNavigation();
  const currentUserId = getCurrentUserId();
  const { followUser, unfollowUser, isFollowing, searchUsersByQuery, searchHikesByQuery, getUserData } = useSocialViewModel();
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState('hikes');
  const [searchResults, setSearchResults] = useState([]);
  const [hikeResults, setHikeResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [followingStatus, setFollowingStatus] = useState({});
  const [loadingFollow, setLoadingFollow] = useState({});
  const [userCache, setUserCache] = useState({});

  useFocusEffect(
    useCallback(() => {
      const unsubscribe = navigation.addListener('focus', () => {});
      return unsubscribe;
    }, [navigation])
  );

  useEffect(() => {
    if (searchQuery.trim().length >= 2) {
      handleSearch(searchQuery);
    } else {
      if (activeTab === 'hikes') {
        setHikeResults([]);
      } else {
        setSearchResults([]);
      }
    }
  }, [activeTab]);

  const handleSearch = async (query) => {
    setSearchQuery(query);
    if (query.trim().length < 2) {
      setSearchResults([]);
      setHikeResults([]);
      return;
    }

    setSearching(true);
    try {
      if (activeTab === 'hikes') {
        const results = await searchHikesByQuery(query);
        const filteredResults = results.filter(hike => hike.userId !== currentUserId);
        setHikeResults(filteredResults);

        const uniqueUserIds = [...new Set(filteredResults.map(hike => hike.userId).filter(Boolean))];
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
      } else {
        const results = await searchUsersByQuery(query);
        const filteredResults = results.filter(user => user.id !== currentUserId);
        setSearchResults(filteredResults);

        const statusMap = {};
        await Promise.all(
          filteredResults.map(async (user) => {
            const following = await isFollowing(currentUserId, user.id);
            statusMap[user.id] = following;
          })
        );
        setFollowingStatus(statusMap);
      }
    } catch (error) {
      if (activeTab === 'hikes') {
        setHikeResults([]);
      } else {
        setSearchResults([]);
      }
    } finally {
      setSearching(false);
    }
  };

  const handleFollowToggle = async (userId) => {
    if (loadingFollow[userId]) return;

    try {
      const isCurrentlyFollowing = followingStatus[userId];
      
      setLoadingFollow(prev => ({
        ...prev,
        [userId]: true,
      }));

      setFollowingStatus(prev => ({
        ...prev,
        [userId]: !isCurrentlyFollowing,
      }));

      if (isCurrentlyFollowing) {
        await unfollowUser(currentUserId, userId);
      } else {
        await followUser(currentUserId, userId);
      }
    } catch (error) {
      const isCurrentlyFollowing = followingStatus[userId];
      setFollowingStatus(prev => ({
        ...prev,
        [userId]: isCurrentlyFollowing,
      }));
    } finally {
      setLoadingFollow(prev => ({
        ...prev,
        [userId]: false,
      }));
    }
  };

  const renderUserItem = ({ item }) => {
    const isUserFollowing = followingStatus[item.id] || false;
    const isLoading = loadingFollow[item.id] || false;
    const photoUrl = typeof item.photoUrl === 'string' ? item.photoUrl : null;

    return (
      <TouchableOpacity 
        style={styles.userItem}
        onPress={() => navigation.navigate('Profile', { userId: item.id })}
      >
        {photoUrl ? (
          <Image source={{ uri: photoUrl }} style={styles.avatar} />
        ) : (
          <View style={styles.avatarPlaceholder}>
            <Text style={styles.avatarText}>
              {(item.displayName || item.username || 'U').charAt(0).toUpperCase()}
            </Text>
          </View>
        )}
        <View style={styles.userInfo}>
          <Text style={styles.displayName}>{item.displayName || item.username || 'Unknown'}</Text>
          <Text style={styles.username}>@{item.username || 'unknown'}</Text>
        </View>
        <TouchableOpacity
          style={[
            styles.followButton, 
            isUserFollowing && styles.followingButton,
            isLoading && styles.loadingButton
          ]}
          onPress={() => handleFollowToggle(item.id)}
          disabled={isLoading}
        >
          {isLoading ? (
            <ActivityIndicator size="small" color={isUserFollowing ? "#6B7280" : "#FFFFFF"} />
          ) : (
            <Text style={[styles.followButtonText, isUserFollowing && styles.followingButtonText]}>
              {isUserFollowing ? 'Following' : 'Follow'}
            </Text>
          )}
        </TouchableOpacity>
      </TouchableOpacity>
    );
  };

  const renderHikeItem = ({ item }) => {
    const hikeUser = userCache[item.userId] || null;
    const likesCount = item.likes?.length || 0;
    const commentsCount = item.comments?.length || 0;
    const gallery = Array.isArray(item.gallery) ? item.gallery.filter(img => typeof img === 'string' || (img && typeof img.uri === 'string')) : [];
    const hasGallery = gallery.length > 0;
    const galleryCount = gallery.length;
    const showMoreBadge = galleryCount > 3;
    const displayCount = Math.min(galleryCount, 3);
    const displayGallery = gallery.slice(0, displayCount);
    const remainingCount = galleryCount - 3;
    const coverImage = typeof item.coverImage === 'string' ? item.coverImage : null;
    const userPhotoUrl = hikeUser && typeof hikeUser.photoUrl === 'string' ? hikeUser.photoUrl : null;

    return (
      <View style={styles.hikeCard}>
        <View style={styles.hikeCardHeader}>
          <TouchableOpacity
            style={styles.hikeCardUserInfo}
            activeOpacity={0.7}
            onPress={() => {
              if (item.userId) {
                navigation.navigate('Profile', { userId: item.userId });
              }
            }}
          >
            {userPhotoUrl ? (
              <Image
                source={{ uri: userPhotoUrl }}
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
                  {item.createdAt && (
                    <>
                      <Text style={styles.hikeCardTimeText}>
                        {formatDateTime(item.createdAt)}
                      </Text>
                      {(() => {
                        if (!item.updatedAt || !item.createdAt) return null;
                        
                        try {
                          const updatedDate = item.updatedAt.toDate ? item.updatedAt.toDate() : new Date(item.updatedAt);
                          const createdDate = item.createdAt.toDate ? item.createdAt.toDate() : new Date(item.createdAt);
                          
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
                                  Edited {formatDateTime(item.updatedAt)}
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
                {item.visibility && (
                  <View style={styles.hikeCardVisibilityContainer}>
                    <Icon 
                      name={getVisibilityIcon(item.visibility)} 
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
          onPress={() => navigation.navigate('PostDetail', { hike: item })}
        >
          {item.title && (
            <Text style={styles.hikeCardTitle} numberOfLines={2}>
              {item.title}
            </Text>
          )}
          {item.description && (
            <Text style={styles.hikeCardDescription} numberOfLines={3}>
              {item.description}
            </Text>
          )}

          {item.tags && item.tags.length > 0 && (
            <View style={styles.hikeCardTags}>
              {item.tags.map((tag, index) => (
                <View key={index} style={styles.tagChip}>
                  <Text style={styles.tagChipText}>#{tag}</Text>
                </View>
              ))}
            </View>
          )}

          <View style={styles.hikeCardMetrics}>
            {item.distance > 0 && (
              <View style={styles.hikeCardMetric}>
                <Icon name="walk-outline" size={13} color="#6B6B6B" />
                <Text style={styles.hikeCardMetricText}>
                  {item.distance.toFixed(2)} km
                </Text>
              </View>
            )}
            {item.duration && (
              <View style={styles.hikeCardMetric}>
                <Icon name="time-outline" size={13} color="#6B6B6B" />
                <Text style={styles.hikeCardMetricText}>{item.duration}</Text>
              </View>
            )}
            {item.difficulty && (
              <View style={styles.hikeCardMetric}>
                <Icon name="flag-outline" size={13} color="#6B6B6B" />
                <Text style={styles.hikeCardMetricText}>{item.difficulty}</Text>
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
          onPress={() => navigation.navigate('PostDetail', { hike: item })}
        >
          <View style={[
            styles.hikeCardCover,
            !hasGallery && styles.hikeCardCoverFull
          ]}>
            {coverImage ? (
              <Image
                source={{ uri: coverImage }}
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
              {displayGallery.map((galleryItem, index) => {
                const itemHeight = galleryCount === 1 
                  ? 250 
                  : galleryCount === 2 
                    ? (250 - 4) / 2 
                    : (250 - 8) / 3;
                
                const imageUri = typeof galleryItem === 'string' ? galleryItem : (galleryItem?.uri || null);
                
                return (
                  <View key={index} style={[styles.galleryItem, { height: itemHeight }]}>
                    {imageUri ? (
                      <Image
                        source={{ uri: imageUri }}
                        style={styles.galleryImage}
                        resizeMode="cover"
                      />
                    ) : (
                      <View style={styles.galleryVideo}>
                        <Icon name="film" size={16} color="#999" />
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
              onPress={() => navigation.navigate('PostDetail', { hike: item })}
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

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.navigate('Social')} style={styles.headerButton}>
          <Icon name="arrow-back" size={24} color="#000000" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Search</Text>
        <View style={styles.headerButton} />
      </View>

      <View style={styles.searchContainer}>
        <View style={styles.searchInputWrapper}>
          <Icon name="search-outline" size={18} color="#6B7280" style={styles.searchIcon} />
          <TextInput
            style={styles.searchInput}
            placeholder={activeTab === 'hikes' ? "Search hikes..." : "Find people by name..."}
            placeholderTextColor="#9CA3AF"
            value={searchQuery}
            onChangeText={handleSearch}
            autoCapitalize="none"
            autoCorrect={false}
            autoFocus={true}
            autoComplete="off"
            importantForAutofill="no"
            textContentType="none"
          />
          {searching && <ActivityIndicator size="small" color="#000000" />}
          {!searching && searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => handleSearch('')} style={styles.clearButton}>
              <Icon name="close-circle" size={18} color="#9CA3AF" />
            </TouchableOpacity>
          )}
        </View>
      </View>

      <View style={styles.tabContainer}>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'hikes' && styles.tabActive]}
          onPress={() => setActiveTab('hikes')}
        >
          <Text style={[styles.tabText, activeTab === 'hikes' && styles.tabTextActive]}>
            Hikes
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'people' && styles.tabActive]}
          onPress={() => setActiveTab('people')}
        >
          <Text style={[styles.tabText, activeTab === 'people' && styles.tabTextActive]}>
            People
          </Text>
        </TouchableOpacity>
      </View>

      <View style={styles.content}>
        {searchQuery.trim().length === 0 && (
          <View style={styles.emptyState}>
            <Icon name="search-outline" size={64} color="#D1D5DB" />
            <Text style={styles.emptyStateText}>
              {activeTab === 'hikes' ? 'Search for hikes' : 'Find people to connect'}
            </Text>
            <Text style={styles.emptyStateSubtext}>
              Type to get started
            </Text>
          </View>
        )}

        {searchQuery.trim().length > 0 && !searching && activeTab === 'hikes' && hikeResults.length === 0 && (
          <View style={styles.emptyState}>
            <Icon name="trail-sign-outline" size={64} color="#D1D5DB" />
            <Text style={styles.emptyStateText}>No hikes found</Text>
            <Text style={styles.emptyStateSubtext}>
              Try a different search term
            </Text>
          </View>
        )}

        {searchQuery.trim().length > 0 && !searching && activeTab === 'people' && searchResults.length === 0 && (
          <View style={styles.emptyState}>
            <Icon name="people-outline" size={64} color="#D1D5DB" />
            <Text style={styles.emptyStateText}>No results</Text>
            <Text style={styles.emptyStateSubtext}>
              Try a different name or keyword
            </Text>
          </View>
        )}

        {activeTab === 'hikes' && hikeResults.length > 0 && (
          <FlatList
            data={hikeResults}
            renderItem={({ item, index }) => (
              <View style={[
                styles.hikeCardWrapper,
                index === hikeResults.length - 1 && styles.hikeCardLast
              ]}>
                {renderHikeItem({ item })}
              </View>
            )}
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.listContainer}
          />
        )}

        {activeTab === 'people' && searchResults.length > 0 && (
          <FlatList
            data={searchResults}
            renderItem={renderUserItem}
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.listContainerPeople}
          />
        )}
      </View>
    </SafeAreaView>
  );
};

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
  searchContainer: {
    paddingHorizontal: 20,
    paddingBottom: 16,
    backgroundColor: '#FFFFFF',
  },
  searchInputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#D1D5DB',
    borderRadius: 12,
    paddingHorizontal: 12,
  },
  searchIcon: {
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    height: 44,
    fontSize: 15,
    color: '#000000',
    fontWeight: '400',
  },
  clearButton: {
    padding: 4,
  },
  tabContainer: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    paddingBottom: 12,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  tab: {
    flex: 1,
    paddingVertical: 12,
    alignItems: 'center',
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  tabActive: {
    borderBottomColor: '#000000',
  },
  tabText: {
    fontSize: 15,
    fontWeight: '500',
    color: '#6B7280',
  },
  tabTextActive: {
    fontWeight: '600',
    color: '#000000',
  },
  content: {
    flex: 1,
  },
  emptyState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 40,
  },
  emptyStateText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#6B7280',
    marginTop: 16,
    textAlign: 'center',
  },
  emptyStateSubtext: {
    fontSize: 14,
    color: '#9CA3AF',
    marginTop: 8,
    textAlign: 'center',
    lineHeight: 20,
  },
  listContainer: {
    paddingTop: 4,
    paddingBottom: 20,
  },
  listContainerPeople: {
    paddingTop: 15,
    paddingHorizontal: 20,
    paddingBottom: 20,
  },
  hikeCardWrapper: {
    marginBottom: 12,
  },
  hikeCardLast: {
    marginBottom: 0,
  },
  userItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 14,
    marginBottom: 10,
    borderWidth: 1.5,
    borderColor: '#E5E7EB',
  },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#F3F4F6',
  },
  avatarPlaceholder: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#F3F4F6',
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  userInfo: {
    flex: 1,
    marginLeft: 14,
  },
  displayName: {
    fontSize: 16,
    fontWeight: '700',
    color: '#000000',
    marginBottom: 4,
    letterSpacing: -0.3,
  },
  username: {
    fontSize: 14,
    color: '#6B7280',
    fontWeight: '500',
  },
  followButton: {
    paddingHorizontal: 18,
    paddingVertical: 9,
    borderRadius: 10,
    backgroundColor: '#000000',
    minWidth: 100,
    alignItems: 'center',
    justifyContent: 'center',
  },
  followingButton: {
    paddingHorizontal: 18,
    paddingVertical: 9,
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#E5E7EB',
    minWidth: 100,
    alignItems: 'center',
    justifyContent: 'center',
  },
  followButtonText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: -0.2,
  },
  followingButtonText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#6B7280',
    letterSpacing: -0.2,
  },
  loadingButton: {
    opacity: 0.7,
  },
  hikeCard: {
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
    paddingBottom: 16,
    overflow: 'visible',
  },
  hikeCardHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 12,
    overflow: 'visible',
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
});

export default SearchScreen;
