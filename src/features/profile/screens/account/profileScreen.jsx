import React, { useState, useEffect, useCallback, useRef } from 'react';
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
  Alert,
  Modal
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import Icon from 'react-native-vector-icons/Ionicons';
import { getCurrentUser } from '../../../../utils/authHelper';
import { useProfileViewModel } from '../../profileViewModel';
import { formatDateTime } from '../../../../utils/dateHelper';
import { getVisibilityIcon } from '../../../../utils/hikeHelper';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const COVER_WIDTH = (SCREEN_WIDTH - 48) * 0.6;
const GALLERY_WIDTH = (SCREEN_WIDTH - 48) * 0.4;
const GALLERY_ITEM_SIZE = GALLERY_WIDTH;

const ProfileScreen = ({ navigation, route }) => {
  const targetUserId = route?.params?.userId;
  const [user, setUser] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  const [hikes, setHikes] = useState([]);
  const [stats, setStats] = useState({
    hikesCount: 0,
    followersCount: 0,
    followingCount: 0,
    streak: 0,
  });
  const [userCache, setUserCache] = useState({});
  const [isFollowing, setIsFollowing] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  
  const currentUser = getCurrentUser();
  const isOwnProfile = !targetUserId || targetUserId === currentUser?.uid;

  const { getUserData, getUserStats, fetchUserHikes, deleteUserHike, checkIsFollowing, followUser, unfollowUser, loading } = useProfileViewModel();

  useEffect(() => {
    loadUserData();
  }, [targetUserId]);

  useFocusEffect(
    useCallback(() => {
      const currentUser = getCurrentUser();
      if (currentUser) {
        loadUserData();
      }
    }, [targetUserId])
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadUserData();
    setRefreshing(false);
  }, []);

  const loadUserData = async () => {
    setIsLoading(true);
    const currentUser = getCurrentUser();
    if (!currentUser) {
      setIsLoading(false);
      return;
    }
    
    try {
      const userId = targetUserId && targetUserId !== currentUser.uid ? targetUserId : currentUser.uid;
      
      const [userData, userStats, userHikes] = await Promise.all([
        getUserData(userId),
        getUserStats(userId).catch(() => ({
          hikesCount: 0,
          followersCount: 0,
          followingCount: 0,
          streak: 0,
        })),
        fetchUserHikes(userId).catch(() => []),
      ]);
      
      setUser(userData);
      setStats(userStats);
      setHikes(userHikes);
      setIsLoading(false);
      
      const isOwnProfileCheck = !targetUserId || targetUserId === currentUser.uid;
      if (!isOwnProfileCheck) {
        checkIsFollowing(currentUser.uid, userId).then(following => {
          setIsFollowing(following);
        }).catch(() => {});
      }

      const uniqueUserIds = [...new Set(userHikes.map(hike => hike.userId).filter(Boolean))];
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
      setIsLoading(false);
    }
  };


  const [menuVisible, setMenuVisible] = useState(null);
  const [menuPosition, setMenuPosition] = useState({ 
    x: 0, 
    y: 0, 
    width: 0, 
    height: 0, 
    dropdownRight: 8 
  });

  const menuButtonRefs = useRef({});

  const measureMenuButton = (hikeId, callback) => {
    const ref = menuButtonRefs.current[hikeId];
    if (ref) {
      ref.measureInWindow((x, y, width, height) => {
        callback({ x, y, width, height });
      });
    }
  };

  const handleMenuPress = (hike) => {
    if (menuVisible === hike.id) {
      setMenuVisible(null);
      return;
    }
    
    const ref = menuButtonRefs.current[hike.id];
    if (ref) {
      setTimeout(() => {
        ref.measureInWindow((x, y, width, height) => {
          const dropdownWidth = 160;
          const rightPosition = SCREEN_WIDTH - x - width;
          const adjustedRight = Math.max(8, Math.min(rightPosition, SCREEN_WIDTH - dropdownWidth - 8));
          
          setMenuPosition({
            x,
            y,
            width,
            height,
            dropdownRight: adjustedRight,
          });
          setMenuVisible(hike.id);
        });
      }, 100);
    } else {
      setMenuPosition({
        x: SCREEN_WIDTH - 200,
        y: 100,
        width: 40,
        height: 40,
        dropdownRight: 8,
      });
      setMenuVisible(hike.id);
    }
  };

  const handleEditHike = (hike) => {
    setMenuVisible(null);
  };

  const handleFollow = async () => {
    const currentUser = getCurrentUser();
    if (!currentUser || !targetUserId) return;
    
    try {
      const result = await followUser(currentUser.uid, targetUserId);
      setIsFollowing(true);
      if (result?.stats) {
        setStats(result.stats);
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to follow user');
    }
  };

  const handleUnfollow = async () => {
    const currentUser = getCurrentUser();
    if (!currentUser || !targetUserId) return;
    
    try {
      const result = await unfollowUser(currentUser.uid, targetUserId);
      setIsFollowing(false);
      if (result?.stats) {
        setStats(result.stats);
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to unfollow user');
    }
  };

  const handleDeleteHike = (hike) => {
    if (!hike || !hike.id) {
      Alert.alert('Error', 'Invalid hike data');
      setMenuVisible(null);
      return;
    }
    setMenuVisible(null);
    Alert.alert(
      'Delete Hike',
      'Are you sure you want to delete this hike?',
      [
        { 
          text: 'Cancel', 
          style: 'cancel',
          onPress: () => {}
        },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              const currentUser = getCurrentUser();
              if (!currentUser) return;
              
              const result = await deleteUserHike(hike.id, currentUser.uid);
              if (result?.stats) {
                setStats(result.stats);
              }
              if (result?.hikes) {
                setHikes(result.hikes);
              }
            } catch (error) {
              Alert.alert('Error', 'Failed to delete hike');
            }
          },
        },
      ]
    );
  };

  const renderHikeCard = (hike) => {
    const currentUser = getCurrentUser();
    const isOwnProfileCard = !targetUserId || targetUserId === currentUser?.uid;
    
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
                const currentTargetUserId = targetUserId || currentUser?.uid;
                if (hike.userId !== currentTargetUserId) {
                  navigation.navigate('Profile', { userId: hike.userId });
                } else if (!targetUserId && hike.userId === currentUser?.uid) {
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
          {isOwnProfileCard && (
            <View style={styles.hikeCardMenuContainer}>
              <TouchableOpacity
                ref={(ref) => {
                  if (ref) {
                    menuButtonRefs.current[hike.id] = ref;
                  }
                }}
                style={styles.hikeCardMenuButton}
                onPress={() => handleMenuPress(hike)}
              >
                <Icon name="ellipsis-horizontal" size={20} color="#000000" />
              </TouchableOpacity>
            </View>
          )}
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

  if (isLoading || !user) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#000000" />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView
        style={styles.container}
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
        <View style={styles.header}>
          {isOwnProfile ? (
            <>
              <TouchableOpacity
                style={styles.headerButton}
                onPress={() => navigation.navigate('EditProfile')}
              >
                <Icon name="create-outline" size={24} color="#000000" />
              </TouchableOpacity>
              <Text style={styles.headerTitle}>
                {user ? user.username : 'Profile'}
              </Text>
              <TouchableOpacity
                style={styles.headerButton}
                onPress={() => navigation.navigate('Settings')}
              >
                <Icon name="settings-outline" size={24} color="#000000" />
              </TouchableOpacity>
            </>
          ) : (
            <>
              <TouchableOpacity
                style={styles.headerButton}
                onPress={() => navigation.goBack()}
              >
                <Icon name="arrow-back" size={24} color="#000000" />
              </TouchableOpacity>
              <Text style={styles.headerTitle}>
                {user ? user.username : 'Profile'}
              </Text>
              <View style={styles.headerButton} />
            </>
          )}
        </View>

        <View style={styles.profileSection}>
          <View style={styles.profileContent}>
            <View style={styles.leftColumn}>
              <View style={styles.avatarContainer}>
                {user.photoUrl ? (
                  <Image
                    source={{ uri: user.photoUrl }}
                    style={styles.profileImage}
                    key={user.photoUrl}
                  />
                ) : (
                  <View style={styles.profileImagePlaceholder}>
                    <Icon name="person" size={50} color="#999" />
                  </View>
                )}
              </View>
            </View>

            <View style={styles.rightColumn}>
              <View style={styles.userNameContainer}>
                <View style={styles.userNameLeft}>
                  <Text style={styles.userName}>{user.displayName}</Text>
                  {stats.streak > 0 && (
                    <View style={styles.streakBadge}>
                      <Icon name="flame" size={13} color="#FF6B35" />
                      <Text style={styles.streakText}>{stats.streak}</Text>
                    </View>
                  )}
                </View>
                {!isOwnProfile && (
                  <TouchableOpacity
                    style={[
                      styles.followButton,
                      isFollowing && styles.followButtonFollowing
                    ]}
                    onPress={isFollowing ? handleUnfollow : handleFollow}
                    activeOpacity={0.7}
                  >
                    <Text style={[
                      styles.followButtonText,
                      isFollowing && styles.followButtonTextFollowing
                    ]}>
                      {isFollowing ? 'Following' : 'Follow'}
                    </Text>
                  </TouchableOpacity>
                )}
              </View>

              <View style={styles.statsContainer}>
                <View style={styles.statItem}>
                  <Text style={styles.statValue}>{stats.hikesCount}</Text>
                  <Text style={styles.statLabel}>Hikes</Text>
                </View>
                <TouchableOpacity
                  style={styles.statItem}
                  onPress={() => {
                    const userId = targetUserId || currentUser?.uid;
                    navigation.navigate('People', { userId, initialTab: 'Followers' });
                  }}
                  activeOpacity={0.7}
                >
                  <Text style={styles.statValue}>{stats.followersCount}</Text>
                  <Text style={styles.statLabel}>Followers</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.statItem}
                  onPress={() => {
                    const userId = targetUserId || currentUser?.uid;
                    navigation.navigate('People', { userId, initialTab: 'Following' });
                  }}
                  activeOpacity={0.7}
                >
                  <Text style={styles.statValue}>{stats.followingCount}</Text>
                  <Text style={styles.statLabel}>Following</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>

          {user.bio && (
            <Text style={styles.bioText} numberOfLines={3}>
              {user.bio}
            </Text>
          )}
        </View>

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
                <Text style={styles.emptyText}>No hikes yet</Text>
              </View>
            }
          />
        </View>
          </ScrollView>

          <Modal
            visible={!!menuVisible}
            transparent={true}
            animationType="none"
            onRequestClose={() => setMenuVisible(null)}
          >
            <TouchableOpacity
              style={styles.modalBackdrop}
              activeOpacity={1}
              onPress={() => setMenuVisible(null)}
            >
              <View style={styles.modalContent} pointerEvents="box-none">
                {hikes.map((hike) => {
                  if (menuVisible !== hike.id) return null;
                  return (
                    <TouchableOpacity
                      key={hike.id}
                      style={[
                        styles.hikeCardMenuDropdownModal,
                        {
                          position: 'absolute',
                          top: menuPosition.y > 0 ? menuPosition.y + menuPosition.height + 4 : 100,
                          right: menuPosition.dropdownRight || 8,
                        }
                      ]}
                      activeOpacity={1}
                      onPress={(e) => e.stopPropagation()}
                    >
                      <TouchableOpacity
                        style={styles.hikeCardMenuOption}
                        onPress={() => {
                          setMenuVisible(null);
                          handleEditHike(hike);
                        }}
                        activeOpacity={0.7}
                      >
                        <Icon name="create-outline" size={18} color="#000000" />
                        <Text style={styles.hikeCardMenuOptionText}>Edit</Text>
                      </TouchableOpacity>
                      <View style={styles.hikeCardMenuDivider} />
                      <TouchableOpacity
                        style={styles.hikeCardMenuOption}
                        activeOpacity={0.7}
                        onPress={() => {
                          setMenuVisible(null);
                          setTimeout(() => {
                            handleDeleteHike(hike);
                          }, 100);
                        }}
                      >
                        <Icon name="trash-outline" size={18} color="#EF4444" />
                        <Text style={[styles.hikeCardMenuOptionText, styles.hikeCardMenuOptionTextDanger]}>
                          Delete
                        </Text>
                      </TouchableOpacity>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </TouchableOpacity>
          </Modal>
        </SafeAreaView>
      );
    };

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  scrollContent: {
    paddingBottom: 0,
    flexGrow: 1,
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
  profileSection: {
    paddingVertical: 21,
    paddingHorizontal: 20,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  profileContent: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 16,
  },
  leftColumn: {
    alignItems: 'center',
    flexShrink: 0,
  },
  rightColumn: {
    flex: 1,
    justifyContent: 'flex-start',
  },
  avatarContainer: {
    marginBottom: 8,
  },
  profileImage: {
    width: 88,
    height: 88,
    borderRadius: 44,
  },
  profileImagePlaceholder: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: '#F5F5F5',
    justifyContent: 'center',
    alignItems: 'center',
  },
  bioText: {
    fontSize: 14,
    color: '#000000',
    lineHeight: 20,
    letterSpacing: -0.2,
    textAlign: 'left',
    marginTop: 12,
    paddingHorizontal: 0,
  },
  userNameContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  userNameLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
    flex: 1,
  },
  userName: {
    fontSize: 18,
    fontWeight: '700',
    color: '#000000',
    letterSpacing: -0.3,
  },
  streakBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFF5F0',
    paddingHorizontal: 7,
    paddingVertical: 4,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#FFE5D9',
    gap: 3,
  },
  streakText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FF6B35',
    letterSpacing: -0.1,
  },
  statsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-start',
    gap: 24,
  },
  statItem: {
    alignItems: 'center',
    flex: 1,
  },
  statValue: {
    fontSize: 18,
    fontWeight: '700',
    color: '#000000',
    letterSpacing: -0.3,
    marginBottom: 2,
  },
  statLabel: {
    fontSize: 11,
    color: '#6B6B6B',
    letterSpacing: -0.1,
  },
  hikesSection: {
    backgroundColor: '#FFFFFF',
    paddingBottom: 0,
    marginBottom: 0,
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
  hikeCardMenuContainer: {
    position: 'relative',
    zIndex: 10000,
  },
  hikeCardMenuButton: {
    padding: 4,
    marginTop: -4,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  modalContent: {
    flex: 1,
  },
  hikeCardMenuDropdownModal: {
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    minWidth: 140,
    maxWidth: 180,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 10,
    zIndex: 1000,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  hikeCardMenuDropdown: {
    position: 'absolute',
    top: 32,
    right: 0,
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    minWidth: 140,
    maxWidth: 180,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 5,
    zIndex: 10000,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  hikeCardMenuOption: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 10,
  },
  hikeCardMenuOptionText: {
    fontSize: 15,
    color: '#050505',
    fontWeight: '500',
  },
  hikeCardMenuOptionTextDanger: {
    color: '#EF4444',
  },
  hikeCardMenuDivider: {
    height: 1,
    backgroundColor: '#E5E7EB',
    marginHorizontal: 8,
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
  followButton: {
    backgroundColor: '#000000',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
    marginLeft: 12,
    flexShrink: 0,
  },
  followButtonFollowing: {
    backgroundColor: '#F5F5F5',
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  followButtonText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  followButtonTextFollowing: {
    color: '#000000',
  },
});

export default ProfileScreen;
