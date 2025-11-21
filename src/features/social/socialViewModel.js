import { useState } from 'react';
import database from '@react-native-firebase/database';
import {
  getUserById,
  getFollowing,
  addFollower,
  removeFollower,
  addFollowing,
  removeFollowing,
  searchUsers,
  getNotifications,
  subscribeToNotifications,
  updateNotification,
  deleteNotification,
} from '../../data/remote/repositories/userRepository';
import { 
  getHikesByUserId, 
  likeHike, 
  unlikeHike, 
  addComment, 
  deleteComment, 
  getHikeById,
  getPublicHikes,
  getUpcomingSchedulesWithReminders,
  checkAndSendHikeReminders,
} from '../../data/remote/repositories/hikeRepository';
import { getCurrentUserId } from '../../utils/authHelper';

export const useSocialViewModel = () => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const fetchFollowingHikes = async (userId) => {
    setLoading(true);
    setError(null);
    try {
      if (!userId?.trim()) {
        throw new Error('User ID is required');
      }

      const followingList = await getFollowing(userId);
      
      if (!followingList || followingList.length === 0) {
        setLoading(false);
        return [];
      }

      const followingUserIds = followingList.map(f => f.userId).filter(Boolean);
      
      const allHikes = await Promise.all(
        followingUserIds.map(async (followingUserId) => {
          try {
            const hikes = await getHikesByUserId(followingUserId);
            return hikes.filter(hike => {
              const visibility = hike.visibility || 'public';
              return visibility === 'public' || visibility === 'followers';
            });
          } catch (error) {
            return [];
          }
        })
      );

      const flattenedHikes = allHikes.flat();
      
      const sortedHikes = flattenedHikes.sort((a, b) => {
        const aDate = a.createdAt?.toDate ? a.createdAt.toDate() : (a.createdAt ? new Date(a.createdAt) : new Date(0));
        const bDate = b.createdAt?.toDate ? b.createdAt.toDate() : (b.createdAt ? new Date(b.createdAt) : new Date(0));
        return bDate.getTime() - aDate.getTime();
      });

      setLoading(false);
      return sortedHikes;
    } catch (error) {
      setError(error.message);
      setLoading(false);
      return [];
    }
  };

  const toggleLikeHike = async (hikeId, userId) => {
    setLoading(true);
    setError(null);
    try {
      const hike = await getHikeById(hikeId);
      if (!hike) {
        throw new Error('Hike not found');
      }
      
      const isLiked = hike.likes?.includes(userId) || false;
      if (isLiked) {
        await unlikeHike(hikeId, userId);
      } else {
        await likeHike(hikeId, userId);
      }
      
      const updatedHike = await getHikeById(hikeId);
      const newIsLiked = updatedHike?.likes?.includes(userId) || false;
      
      setLoading(false);
      return { isLiked: newIsLiked, hike: updatedHike };
    } catch (error) {
      setError(error.message);
      setLoading(false);
      throw error;
    }
  };

  const addHikeComment = async (hikeId, userId, content) => {
    setLoading(true);
    setError(null);
    try {
      if (!hikeId?.trim()) {
        throw new Error('Hike ID is required');
      }
      if (!userId?.trim()) {
        throw new Error('User ID is required');
      }
      if (!content?.trim()) {
        throw new Error('Comment content is required');
      }
      
      const trimmedContent = content.trim();
      
      await addComment(hikeId, { userId, content: trimmedContent });
      const updatedHike = await getHikeById(hikeId);
      
      setLoading(false);
      return { success: true, hike: updatedHike };
    } catch (error) {
      setError(error.message);
      setLoading(false);
      throw error;
    }
  };

  const removeHikeComment = async (hikeId, comment) => {
    setLoading(true);
    setError(null);
    try {
      if (!hikeId?.trim()) {
        throw new Error('Hike ID is required');
      }
      if (!comment) {
        throw new Error('Comment is required');
      }
      
      await deleteComment(hikeId, comment);
      const updatedHike = await getHikeById(hikeId);
      
      setLoading(false);
      return { success: true, hike: updatedHike };
    } catch (error) {
      setError(error.message);
      setLoading(false);
      throw error;
    }
  };

  const enrichCommentsWithUsers = async (comments) => {
    if (!comments || comments.length === 0) return [];
    
    try {
      const commentsWithUsers = await Promise.all(
        comments.map(async (comment) => {
          try {
            const commentUser = await getUserById(comment.userId);
            return { ...comment, user: commentUser };
          } catch {
            return { ...comment, user: null };
          }
        })
      );
      return commentsWithUsers;
    } catch (error) {
      return comments.map(comment => ({ ...comment, user: null }));
    }
  };

  const enrichLikesWithUsers = async (likeUserIds, followingUserIds = new Set()) => {
    if (!likeUserIds || likeUserIds.length === 0) return [];
    
    try {
      const users = await Promise.all(
        likeUserIds.map(userId => 
          getUserById(userId).catch(() => null)
        )
      );
      const validUsers = users.filter(Boolean);
      
      validUsers.sort((a, b) => {
        const aFollowing = followingUserIds.has(a.id || a.userId);
        const bFollowing = followingUserIds.has(b.id || b.userId);
        if (aFollowing && !bFollowing) return -1;
        if (!aFollowing && bFollowing) return 1;
        return 0;
      });
      
      return validUsers;
    } catch (error) {
      return [];
    }
  };

  const fetchFollowing = async (userId) => {
    setLoading(true);
    setError(null);
    try {
      const followingList = await getFollowing(userId);
      const followingWithDetails = await Promise.all(
        followingList.map(async (following) => {
          const userDetails = await getUserById(following.userId);
          return {
            ...following,
            ...userDetails,
          };
        })
      );
      setLoading(false);
      return followingWithDetails;
    } catch (error) {
      setError(error.message);
      setLoading(false);
      throw error;
    }
  };

  const followUser = async (currentUserId, targetUserId) => {
    setLoading(true);
    setError(null);
    try {
      await Promise.all([
        addFollower(targetUserId, currentUserId),
        addFollowing(currentUserId, targetUserId),
      ]);
      setLoading(false);
      return true;
    } catch (error) {
      setError(error.message);
      setLoading(false);
      throw error;
    }
  };

  const unfollowUser = async (currentUserId, targetUserId) => {
    setLoading(true);
    setError(null);
    try {
      await Promise.all([
        removeFollower(targetUserId, currentUserId),
        removeFollowing(currentUserId, targetUserId),
      ]);
      setLoading(false);
      return true;
    } catch (error) {
      setError(error.message);
      setLoading(false);
      throw error;
    }
  };

  const isFollowing = async (currentUserId, targetUserId) => {
    try {
      const followingList = await getFollowing(currentUserId);
      return followingList.some(f => f.userId === targetUserId);
    } catch (error) {
      return false;
    }
  };

  const searchUsersByQuery = async (query) => {
    setLoading(true);
    setError(null);
    try {
      const results = await searchUsers(query);
      setLoading(false);
      return results;
    } catch (error) {
      setError(error.message);
      setLoading(false);
      throw error;
    }
  };

  const searchHikesByQuery = async (query) => {
    setLoading(true);
    setError(null);
    try {
      if (!query?.trim()) {
        setLoading(false);
        return [];
      }

      const searchTerm = query.trim().toLowerCase();
      const currentUserId = getCurrentUserId();
      
      const publicHikes = await getPublicHikes(200);
      
      let followingHikes = [];
      if (currentUserId) {
        try {
          const followingList = await getFollowing(currentUserId);
          const followingUserIds = followingList.map(f => f.userId).filter(Boolean);
          
          const allHikes = await Promise.all(
            followingUserIds.map(async (followingUserId) => {
              try {
                const hikes = await getHikesByUserId(followingUserId);
                return hikes.filter(hike => {
                  const visibility = hike.visibility || 'public';
                  return visibility === 'public' || visibility === 'followers';
                });
              } catch (error) {
                return [];
              }
            })
          );
          followingHikes = allHikes.flat();
        } catch (error) {}
      }

      const allHikes = [...publicHikes, ...followingHikes];
      
      const uniqueHikes = new Map();
      allHikes.forEach(hike => {
        if (!uniqueHikes.has(hike.id)) {
          uniqueHikes.set(hike.id, hike);
        }
      });

      const uniqueUserIds = [...new Set(Array.from(uniqueHikes.values()).map(h => h.userId).filter(Boolean))];
      const userDataMap = new Map();
      
      await Promise.all(
        uniqueUserIds.map(async (userId) => {
          try {
            const user = await getUserById(userId);
            if (user) {
              userDataMap.set(userId, user);
            }
          } catch (error) {}
        })
      );

      const difficultyMap = {
        'ea': ['easy'],
        'eas': ['easy'],
        'easy': ['easy'],
        'me': ['medium'],
        'med': ['medium'],
        'medium': ['medium'],
        'ha': ['hard'],
        'har': ['hard'],
        'hard': ['hard'],
      };

      const getDifficultyMatches = (term) => {
        const matches = [];
        for (const [key, values] of Object.entries(difficultyMap)) {
          if (key.includes(term) || term.includes(key)) {
            matches.push(...values);
          }
        }
        return matches;
      };

      const searchResults = Array.from(uniqueHikes.values())
        .map(hike => {
          let score = 0;
          const title = (hike.title || '').toLowerCase();
          const description = (hike.description || '').toLowerCase();
          const difficulty = (hike.difficulty || '').toLowerCase();
          const tags = (hike.tags || []).join(' ').toLowerCase();
          
          const user = userDataMap.get(hike.userId);
          const userName = (user?.displayName || '').toLowerCase();
          const username = (user?.username || '').toLowerCase();
          const userSearchText = `${userName} ${username}`.trim();

          if (title === searchTerm) {
            score += 20;
          } else if (title.startsWith(searchTerm)) {
            score += 15;
          } else if (title.includes(searchTerm)) {
            score += 10;
          }

          const titleWords = title.split(/\s+/);
          titleWords.forEach(word => {
            if (word.startsWith(searchTerm)) {
              score += 8;
            } else if (word.includes(searchTerm)) {
              score += 5;
            }
          });

          if (userName.includes(searchTerm) || username.includes(searchTerm)) {
            score += 12;
            if (userName.startsWith(searchTerm) || username.startsWith(searchTerm)) {
              score += 5;
            }
          }

          const userNameWords = userSearchText.split(/\s+/);
          userNameWords.forEach(word => {
            if (word.startsWith(searchTerm)) {
              score += 6;
            } else if (word.includes(searchTerm)) {
              score += 3;
            }
          });

          if (tags.includes(searchTerm)) {
            score += 8;
            const tagWords = tags.split(/\s+/);
            tagWords.forEach(tag => {
              if (tag.startsWith(searchTerm)) {
                score += 4;
              }
            });
          }

          if (description.includes(searchTerm)) {
            score += 4;
            if (description.indexOf(searchTerm) < 50) {
              score += 2;
            }
          }

          const difficultyMatches = getDifficultyMatches(searchTerm);
          if (difficultyMatches.includes(difficulty)) {
            score += 6;
          } else if (difficulty.includes(searchTerm)) {
            score += 3;
          } else if (searchTerm.length >= 2) {
            if ((searchTerm === 'ea' || searchTerm === 'eas' || searchTerm.startsWith('eas')) && difficulty === 'easy') {
              score += 4;
            } else if ((searchTerm === 'me' || searchTerm === 'med' || searchTerm.startsWith('med')) && difficulty === 'medium') {
              score += 4;
            } else if ((searchTerm === 'ha' || searchTerm === 'har' || searchTerm.startsWith('har')) && difficulty === 'hard') {
              score += 4;
            }
          }

          return { hike, score, user };
        })
        .filter(item => item.score > 0)
        .sort((a, b) => {
          if (b.score !== a.score) {
            return b.score - a.score;
          }
          const aDate = a.hike.createdAt?.toDate ? a.hike.createdAt.toDate() : (a.hike.createdAt ? new Date(a.hike.createdAt) : new Date(0));
          const bDate = b.hike.createdAt?.toDate ? b.hike.createdAt.toDate() : (b.hike.createdAt ? new Date(b.hike.createdAt) : new Date(0));
          return bDate.getTime() - aDate.getTime();
        })
        .map(item => item.hike);

      setLoading(false);
      return searchResults;
    } catch (error) {
      setError(error.message);
      setLoading(false);
      return [];
    }
  };

  const getUserData = async (userId) => {
    try {
      return await getUserById(userId);
    } catch (error) {
      return null;
    }
  };

  const fetchNotifications = async (userId) => {
    setLoading(true);
    setError(null);
    try {
      if (!userId?.trim()) {
        throw new Error('User ID is required');
      }
      
      const notifications = await getNotifications(userId);
      
      const sortedNotifications = notifications.sort((a, b) => {
        const aTime = a.createdAt || 0;
        const bTime = b.createdAt || 0;
        return bTime - aTime;
      });
      
      const enrichedNotifications = await Promise.all(
        sortedNotifications.map(async (notif) => {
          if (notif.actorId) {
            try {
              const actor = await getUserById(notif.actorId);
              return { ...notif, actor };
            } catch {
              return { ...notif, actor: null };
            }
          }
          return { ...notif, actor: null };
        })
      );
      
      setLoading(false);
      return enrichedNotifications;
    } catch (error) {
      setError(error.message);
      setLoading(false);
      return [];
    }
  };

  const subscribeToNotificationsRealtime = (userId, callback) => {
    if (!userId?.trim()) {
      return () => {};
    }

    let enrichedCache = new Map();
    
    const unsubscribe = subscribeToNotifications(userId, async (notifications) => {
      try {
        const enrichedNotifications = await Promise.all(
          notifications.map(async (notif) => {
            if (notif.actorId) {
              if (enrichedCache.has(notif.actorId)) {
                return { ...notif, actor: enrichedCache.get(notif.actorId) };
              }
              
              try {
                const actor = await getUserById(notif.actorId);
                enrichedCache.set(notif.actorId, actor);
                return { ...notif, actor };
              } catch {
                return { ...notif, actor: null };
              }
            }
            return { ...notif, actor: null };
          })
        );
        
        callback(enrichedNotifications);
      } catch (error) {
        callback(notifications);
      }
    });

    return unsubscribe;
  };

  const subscribeToUnreadCount = (userId, callback) => {
    if (!userId?.trim()) {
      return () => {};
    }

    const notificationsRef = database().ref(`users/${userId}/notifications`);
    
    const listener = notificationsRef.on('value', (snapshot) => {
      try {
        if (!snapshot.exists()) {
          callback(0);
          return;
        }
        
        const data = snapshot.val();
        const notifications = Object.values(data || {});
        const unreadCount = notifications.filter(n => !n.isRead).length;
        
        callback(unreadCount);
      } catch (error) {
        callback(0);
      }
    });

    return () => {
      notificationsRef.off('value', listener);
    };
  };

  const markNotificationAsRead = async (userId, notificationId) => {
    setLoading(true);
    setError(null);
    try {
      await updateNotification(userId, notificationId, { isRead: true });
      setLoading(false);
      return true;
    } catch (error) {
      setError(error.message);
      setLoading(false);
      throw error;
    }
  };

  const removeNotification = async (userId, notificationId) => {
    setLoading(true);
    setError(null);
    try {
      await deleteNotification(userId, notificationId);
      setLoading(false);
      return true;
    } catch (error) {
      setError(error.message);
      setLoading(false);
      throw error;
    }
  };

  const getUpcomingHikeSchedulesWithReminders = async (userId) => {
    setLoading(true);
    setError(null);
    try {
      if (!userId?.trim()) {
        throw new Error('User ID is required');
      }
      
      const schedules = await getUpcomingSchedulesWithReminders(userId);
      setLoading(false);
      return schedules;
    } catch (error) {
      setError(error.message);
      setLoading(false);
      return [];
    }
  };

  const checkHikeReminders = async (userId) => {
    try {
      if (!userId?.trim()) {
        return;
      }
      
      await checkAndSendHikeReminders(userId);
    } catch (error) {}
  };

  return {
    loading,
    error,
    fetchFollowingHikes,
    toggleLikeHike,
    addHikeComment,
    removeHikeComment,
    enrichCommentsWithUsers,
    enrichLikesWithUsers,
    fetchFollowing,
    followUser,
    unfollowUser,
    isFollowing,
    searchUsersByQuery,
    searchHikesByQuery,
    getUserData,
    fetchNotifications,
    subscribeToNotificationsRealtime,
    subscribeToUnreadCount,
    markNotificationAsRead,
    removeNotification,
    getUpcomingHikeSchedulesWithReminders,
    checkHikeReminders,
  };
};
