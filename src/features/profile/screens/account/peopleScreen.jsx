import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  TouchableOpacity,
  FlatList,
  ActivityIndicator,
  Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/Ionicons';
import { useNavigation } from '@react-navigation/native';
import { createMaterialTopTabNavigator } from '@react-navigation/material-top-tabs';
import { useProfileViewModel } from '../../profileViewModel';
import { getCurrentUserId, getCurrentUser } from '../../../../utils/authHelper';

const Tab = createMaterialTopTabNavigator();

// Followers Tab Component
const FollowersTab = ({ userId, onCountChange, followingCount, onFollowChange, getUserData, tabRef }) => {
  const navigation = useNavigation();
  const currentUserId = getCurrentUserId();
  const { loading, fetchFollowers, checkIsFollowing, followUser, unfollowUser, removeFollowerFromMyList } = useProfileViewModel();
  const [followers, setFollowers] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [filteredFollowers, setFilteredFollowers] = useState([]);
  const [followingStatus, setFollowingStatus] = useState({});
  const [loadingFollow, setLoadingFollow] = useState({});
  const [loadingRemove, setLoadingRemove] = useState({});

  // Expose methods to parent via ref
  useEffect(() => {
    if (tabRef) {
      tabRef.current = {
        updateFollowingStatus: (targetUserId, isFollowing) => {
          setFollowingStatus(prev => ({
            ...prev,
            [targetUserId]: isFollowing,
          }));
        }
      };
    }
  }, [tabRef]);

  useEffect(() => {
    if (userId) {
      loadFollowers();
    }
  }, [userId]);

  const loadFollowers = async () => {
    try {
      const followersList = await fetchFollowers(userId);
      setFollowers(followersList);
      
      if (onCountChange) {
        onCountChange({ followers: followersList.length });
      }
      
      // Check following status for each follower
      if (currentUserId) {
        const statusMap = {};
        await Promise.all(
          followersList.map(async (follower) => {
            const followerId = follower.userId || follower.id;
            if (followerId && followerId !== currentUserId) {
              const isFollowing = await checkIsFollowing(currentUserId, followerId);
              statusMap[followerId] = isFollowing;
            }
          })
        );
        setFollowingStatus(statusMap);
      }
    } catch (error) {
      setFollowers([]);
      if (onCountChange) {
        onCountChange({ followers: 0 });
      }
    }
  };

  useEffect(() => {
    if (searchQuery.trim() === '') {
      setFilteredFollowers(followers);
    } else {
      const query = searchQuery.toLowerCase();
      const filtered = followers.filter(
        (user) =>
          user.displayName?.toLowerCase().includes(query) ||
          user.username?.toLowerCase().includes(query)
      );
      setFilteredFollowers(filtered);
    }
  }, [searchQuery, followers]);

  const handleFollowToggle = async (targetUserId) => {
    if (loadingFollow[targetUserId] || !currentUserId || targetUserId === currentUserId) return;

    try {
      const isCurrentlyFollowing = followingStatus[targetUserId] || false;
      
      setLoadingFollow(prev => ({
        ...prev,
        [targetUserId]: true,
      }));

      // Optimistic update
      setFollowingStatus(prev => ({
        ...prev,
        [targetUserId]: !isCurrentlyFollowing,
      }));

      if (isCurrentlyFollowing) {
        await unfollowUser(currentUserId, targetUserId);
        // Update following count when unfollowing
        if (onCountChange && userId === currentUserId) {
          onCountChange({ following: followingCount - 1 });
        }
        // Notify Following tab to remove this user
        if (onFollowChange) {
          onFollowChange({ action: 'unfollow', userId: targetUserId });
        }
      } else {
        await followUser(currentUserId, targetUserId);
        // Update following count when following
        if (onCountChange && userId === currentUserId) {
          onCountChange({ following: followingCount + 1 });
        }
        // Notify Following tab to add this user
        if (onFollowChange && getUserData) {
          try {
            const userData = await getUserData(targetUserId);
            if (userData) {
              onFollowChange({ 
                action: 'follow', 
                user: {
                  ...userData,
                  userId: targetUserId,
                  id: targetUserId
                }
              });
            }
          } catch (error) {
            // If can't get user data, just notify to reload
            onFollowChange({ action: 'reload' });
          }
        }
      }

      // Refresh following status to ensure consistency
      const updatedStatus = await checkIsFollowing(currentUserId, targetUserId);
      setFollowingStatus(prev => ({
        ...prev,
        [targetUserId]: updatedStatus,
      }));
    } catch (error) {
      // Revert on error
      const isCurrentlyFollowing = followingStatus[targetUserId] || false;
      setFollowingStatus(prev => ({
        ...prev,
        [targetUserId]: isCurrentlyFollowing,
      }));
    } finally {
      setLoadingFollow(prev => {
        const newState = { ...prev };
        delete newState[targetUserId];
        return newState;
      });
    }
  };

  const handleRemoveFollower = async (followerId) => {
    if (loadingRemove[followerId] || !currentUserId || !userId || followerId === currentUserId) return;
    if (userId !== currentUserId) return; // Only allow if viewing own profile

    try {
      setLoadingRemove(prev => ({
        ...prev,
        [followerId]: true,
      }));

      // Optimistic update - remove from list immediately
      setFollowers(prev => prev.filter(f => (f.userId || f.id) !== followerId));
      if (onCountChange) {
        onCountChange({ followers: followers.length - 1 });
      }

      await removeFollowerFromMyList(userId, followerId);
      
      // Reload to ensure consistency
      await loadFollowers();
    } catch (error) {
      // Reload on error to restore state
      await loadFollowers();
    } finally {
      setLoadingRemove(prev => {
        const newState = { ...prev };
        delete newState[followerId];
        return newState;
      });
    }
  };

  const renderFollowerItem = ({ item }) => {
    const followerId = item.userId || item.id;
    const isUserFollowing = followingStatus[followerId] || false;
    const isLoading = loadingFollow[followerId] || false;
    const isRemoving = loadingRemove[followerId] || false;
    const isCurrentUser = followerId === currentUserId;
    const isOwnProfile = userId === currentUserId;

    return (
      <TouchableOpacity
        style={styles.userItem}
        onPress={() => {
          if (followerId) {
            navigation.navigate('Profile', { userId: followerId });
          }
        }}
        activeOpacity={0.7}
      >
        {item.photoUrl ? (
          <Image
            source={{ uri: item.photoUrl }}
            style={styles.avatar}
          />
        ) : (
          <View style={styles.avatarPlaceholder}>
            <Icon name="person" size={24} color="#9CA3AF" />
          </View>
        )}
        <View style={styles.userInfo}>
          <Text style={styles.displayName}>{item.displayName || 'Unknown User'}</Text>
          <Text style={styles.username}>@{item.username || 'unknown'}</Text>
        </View>
        {!isCurrentUser && (
          <View style={styles.actionButtons}>
            {isOwnProfile && (
              <TouchableOpacity
                style={[styles.removeButton, isRemoving && styles.loadingButton]}
                onPress={(e) => {
                  e.stopPropagation();
                  handleRemoveFollower(followerId);
                }}
                disabled={isRemoving}
                activeOpacity={0.7}
              >
                {isRemoving ? (
                  <ActivityIndicator size="small" color="#EF4444" />
                ) : (
                  <Icon name="close-circle" size={20} color="#EF4444" />
                )}
              </TouchableOpacity>
            )}
            {isOwnProfile && <View style={{ width: 8 }} />}
            <TouchableOpacity
              style={[
                isUserFollowing ? styles.followButtonFollowing : styles.followButton,
                isLoading && styles.loadingButton
              ]}
              onPress={(e) => {
                e.stopPropagation();
                handleFollowToggle(followerId);
              }}
              disabled={isLoading}
              activeOpacity={0.7}
            >
              {isLoading ? (
                <ActivityIndicator size="small" color={isUserFollowing ? "#6B7280" : "#FFFFFF"} />
              ) : (
                <Text style={isUserFollowing ? styles.followButtonTextFollowing : styles.followButtonText}>
                  {isUserFollowing ? 'Following' : 'Follow'}
                </Text>
              )}
            </TouchableOpacity>
          </View>
        )}
      </TouchableOpacity>
    );
  };

  if (loading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#000000" />
      </View>
    );
  }

  return (
    <View style={styles.tabContainer}>
      {/* Search Box */}
      <View style={styles.searchContainer}>
        <View style={styles.searchInputWrapper}>
          <Icon name="search-outline" size={18} color="#6B7280" style={styles.searchIcon} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search followers..."
            placeholderTextColor="#9CA3AF"
            value={searchQuery}
            onChangeText={setSearchQuery}
            autoCapitalize="none"
            autoCorrect={false}
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery('')} style={styles.clearButton}>
              <Icon name="close-circle" size={18} color="#9CA3AF" />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {filteredFollowers.length === 0 ? (
        <View style={styles.emptyState}>
          <Icon name="people-outline" size={64} color="#D1D5DB" />
          <Text style={styles.emptyStateText}>
            {searchQuery ? 'No followers found' : 'No followers yet'}
          </Text>
        </View>
      ) : (
        <FlatList
          data={filteredFollowers}
          renderItem={renderFollowerItem}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContainer}
        />
      )}
    </View>
  );
};

// Following Tab Component
const FollowingTab = ({ userId, onCountChange, onFollowChange, tabRef }) => {
  const navigation = useNavigation();
  const currentUserId = getCurrentUserId();
  const { loading, fetchFollowing, unfollowUser } = useProfileViewModel();
  const [following, setFollowing] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [filteredFollowing, setFilteredFollowing] = useState([]);
  const [loadingUnfollow, setLoadingUnfollow] = useState({});

  // Expose methods to parent via ref
  useEffect(() => {
    if (tabRef) {
      tabRef.current = {
        addUser: (user) => {
          setFollowing(prev => {
            // Check if user already exists
            const exists = prev.some(f => (f.userId || f.id) === (user.userId || user.id));
            if (exists) return prev;
            const newList = [...prev, user];
            if (onCountChange) {
              onCountChange({ following: newList.length });
            }
            return newList;
          });
        },
        removeUser: (targetUserId) => {
          setFollowing(prev => {
            const newList = prev.filter(f => (f.userId || f.id) !== targetUserId);
            if (onCountChange) {
              onCountChange({ following: newList.length });
            }
            return newList;
          });
        },
        reload: () => {
          loadFollowing();
        }
      };
    }
  }, [tabRef, following.length, onCountChange]);

  useEffect(() => {
    if (userId) {
      loadFollowing();
    }
  }, [userId]);

  const loadFollowing = async () => {
    try {
      const followingList = await fetchFollowing(userId);
      setFollowing(followingList);
      if (onCountChange) {
        onCountChange({ following: followingList.length });
      }
    } catch (error) {
      setFollowing([]);
      if (onCountChange) {
        onCountChange({ following: 0 });
      }
    }
  };

  useEffect(() => {
    if (searchQuery.trim() === '') {
      setFilteredFollowing(following);
    } else {
      const query = searchQuery.toLowerCase();
      const filtered = following.filter(
        (user) =>
          user.displayName?.toLowerCase().includes(query) ||
          user.username?.toLowerCase().includes(query)
      );
      setFilteredFollowing(filtered);
    }
  }, [searchQuery, following]);

  const handleUnfollow = async (targetUserId) => {
    if (loadingUnfollow[targetUserId] || !currentUserId || targetUserId === currentUserId) return;

    try {
      setLoadingUnfollow(prev => ({
        ...prev,
        [targetUserId]: true,
      }));

      // Optimistic update - remove from list immediately
      setFollowing(prev => prev.filter(f => (f.userId || f.id) !== targetUserId));
      if (onCountChange) {
        onCountChange({ following: following.length - 1 });
      }

      await unfollowUser(currentUserId, targetUserId);
      
      // Notify Followers tab to update button state
      if (onFollowChange) {
        onFollowChange({ action: 'unfollow', userId: targetUserId });
      }
      
      // Reload to ensure consistency
      await loadFollowing();
    } catch (error) {
      // Reload on error to restore state
      await loadFollowing();
    } finally {
      setLoadingUnfollow(prev => {
        const newState = { ...prev };
        delete newState[targetUserId];
        return newState;
      });
    }
  };

  const renderFollowingItem = ({ item }) => {
    const followingId = item.userId || item.id;
    const isLoading = loadingUnfollow[followingId] || false;
    const isCurrentUser = followingId === currentUserId;

    return (
      <TouchableOpacity
        style={styles.userItem}
        onPress={() => {
          if (followingId) {
            navigation.navigate('Profile', { userId: followingId });
          }
        }}
        activeOpacity={0.7}
      >
        {item.photoUrl ? (
          <Image
            source={{ uri: item.photoUrl }}
            style={styles.avatar}
          />
        ) : (
          <View style={styles.avatarPlaceholder}>
            <Icon name="person" size={24} color="#9CA3AF" />
          </View>
        )}
        <View style={styles.userInfo}>
          <Text style={styles.displayName}>{item.displayName || 'Unknown User'}</Text>
          <Text style={styles.username}>@{item.username || 'unknown'}</Text>
        </View>
        {!isCurrentUser && (
          <TouchableOpacity
            style={[
              styles.followButtonFollowing,
              isLoading && styles.loadingButton
            ]}
            onPress={(e) => {
              e.stopPropagation();
              handleUnfollow(followingId);
            }}
            disabled={isLoading}
            activeOpacity={0.7}
          >
            {isLoading ? (
              <ActivityIndicator size="small" color="#6B7280" />
            ) : (
              <Text style={styles.followButtonTextFollowing}>Following</Text>
            )}
          </TouchableOpacity>
        )}
      </TouchableOpacity>
    );
  };

  if (loading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#000000" />
      </View>
    );
  }

  return (
    <View style={styles.tabContainer}>
      {/* Search Box */}
      <View style={styles.searchContainer}>
        <View style={styles.searchInputWrapper}>
          <Icon name="search-outline" size={18} color="#6B7280" style={styles.searchIcon} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search following..."
            placeholderTextColor="#9CA3AF"
            value={searchQuery}
            onChangeText={setSearchQuery}
            autoCapitalize="none"
            autoCorrect={false}
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery('')} style={styles.clearButton}>
              <Icon name="close-circle" size={18} color="#9CA3AF" />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {filteredFollowing.length === 0 ? (
        <View style={styles.emptyState}>
          <Icon name="people-outline" size={64} color="#D1D5DB" />
          <Text style={styles.emptyStateText}>
            {searchQuery ? 'No users found' : 'Not following anyone yet'}
          </Text>
        </View>
      ) : (
        <FlatList
          data={filteredFollowing}
          renderItem={renderFollowingItem}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContainer}
        />
      )}
    </View>
  );
};

const PeopleScreen = ({ route, navigation }) => {
  const targetUserId = route?.params?.userId;
  const initialTab = route?.params?.initialTab || 'Followers';
  const currentUser = getCurrentUser();
  const userId = targetUserId || currentUser?.uid;
  const { fetchFollowers, fetchFollowing, getUserData } = useProfileViewModel();
  const [user, setUser] = useState(null);
  const [followers, setFollowers] = useState([]);
  const [following, setFollowing] = useState([]);
  const [followerCount, setFollowerCount] = useState(0);
  const [followingCount, setFollowingCount] = useState(0);
  const followingTabRef = useRef(null);
  const followersTabRef = useRef(null);

  useEffect(() => {
    if (userId) {
      loadUserData();
      loadCounts();
    }
  }, [userId]);

  const loadUserData = async () => {
    getUserData(userId).then(userData => {
      setUser(userData);
    }).catch(() => {
      setUser(null);
    });
  };

  const loadCounts = async () => {
    Promise.all([
      fetchFollowers(userId).catch(() => []),
      fetchFollowing(userId).catch(() => []),
    ]).then(([followersList, followingList]) => {
      setFollowers(followersList);
      setFollowing(followingList);
      setFollowerCount(followersList.length);
      setFollowingCount(followingList.length);
    }).catch(() => {
      setFollowers([]);
      setFollowing([]);
      setFollowerCount(0);
      setFollowingCount(0);
    });
  };

  const handleCountChange = (counts) => {
    if (counts.followers !== undefined) {
      setFollowerCount(counts.followers);
    }
    if (counts.following !== undefined) {
      setFollowingCount(counts.following);
    }
  };

  const handleFollowChangeFromFollowers = (data) => {
    // When follow/unfollow happens in Followers tab, update Following tab
    if (followingTabRef.current) {
      if (data.action === 'follow' && data.user) {
        // Add user to following list
        followingTabRef.current.addUser(data.user);
      } else if (data.action === 'unfollow') {
        // Remove user from following list
        followingTabRef.current.removeUser(data.userId);
      } else if (data.action === 'reload') {
        // Reload following list
        followingTabRef.current.reload();
      }
    }
  };

  const handleFollowChangeFromFollowing = (data) => {
    // When unfollow happens in Following tab, update Followers tab button state
    if (followersTabRef.current && data.action === 'unfollow') {
      followersTabRef.current.updateFollowingStatus(data.userId, false);
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.headerButton}>
          <Icon name="arrow-back" size={24} color="#000000" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>
          {user ? user.username : 'People'}
        </Text>
        <View style={styles.headerButton} />
      </View>

      <Tab.Navigator
        initialRouteName={initialTab}
        screenOptions={{
          tabBarActiveTintColor: '#000000',
          tabBarInactiveTintColor: '#6B7280',
          tabBarIndicatorStyle: {
            backgroundColor: '#000000',
            height: 3,
          },
          tabBarLabelStyle: {
            fontSize: 15,
            fontWeight: '700',
            textTransform: 'none',
            letterSpacing: -0.3,
          },
          tabBarStyle: {
            backgroundColor: '#FFFFFF',
            elevation: 0,
            shadowOpacity: 0,
            borderBottomWidth: 1,
            borderBottomColor: '#F3F4F6',
          },
        }}
      >
        <Tab.Screen
          name="Followers"
          options={{ tabBarLabel: `${followerCount} Followers` }}
        >
          {() => <FollowersTab 
            userId={userId} 
            onCountChange={handleCountChange} 
            followingCount={followingCount}
            onFollowChange={handleFollowChangeFromFollowers}
            getUserData={getUserData}
            tabRef={followersTabRef}
          />}
        </Tab.Screen>
        <Tab.Screen
          name="Following"
          options={{ tabBarLabel: `${followingCount} Following` }}
        >
          {() => <FollowingTab 
            userId={userId} 
            onCountChange={handleCountChange}
            onFollowChange={handleFollowChangeFromFollowing}
            tabRef={followingTabRef}
          />}
        </Tab.Screen>
      </Tab.Navigator>
    </SafeAreaView>
  );
};

export default PeopleScreen;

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
  tabContainer: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  searchContainer: {
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 16,
    backgroundColor: '#FFFFFF',
  },
  searchInputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F9FAFB',
    borderWidth: 1.5,
    borderColor: '#E5E7EB',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 2,
  },
  searchIcon: {
    marginRight: 10,
  },
  searchInput: {
    flex: 1,
    height: 44,
    fontSize: 16,
    color: '#000000',
    fontWeight: '400',
  },
  clearButton: {
    padding: 6,
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
  },
  listContainer: {
    paddingHorizontal: 20,
    paddingBottom: 20,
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
  userInfo: {
    flex: 1,
    marginLeft: 14,
  },
  actionButtons: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  removeButton: {
    padding: 6,
    borderRadius: 8,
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
  unfollowButton: {
    paddingHorizontal: 18,
    paddingVertical: 9,
    borderRadius: 10,
    backgroundColor: '#000000',
  },
  unfollowButtonText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: -0.2,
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
  followButtonFollowing: {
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
  followButtonContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  followButtonText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: -0.2,
  },
  followButtonTextFollowing: {
    color: '#6B7280',
  },
  followButtonIcon: {
    marginLeft: 2,
  },
  loadingButton: {
    opacity: 0.7,
  },
  emptyState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 40,
    paddingBottom: 80,
  },
  emptyStateText: {
    fontSize: 16,
    color: '#9CA3AF',
    marginTop: 20,
    textAlign: 'center',
    lineHeight: 24,
    fontWeight: '500',
  },
});
