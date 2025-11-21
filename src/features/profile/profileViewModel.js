import { useState } from 'react';
import {
  getUserById,
  getUserByUsername,
  updateUser,
  getUserDevices,
  deleteUserDevice,
  getFollowers,
  getFollowing,
  addFollower,
  removeFollower,
  addFollowing,
  removeFollowing,
} from '../../data/remote/repositories/userRepository';
import { getHikesByUserId, deleteHike, likeHike, unlikeHike, addComment, deleteComment, getHikeById } from '../../data/remote/repositories/hikeRepository';
import { uploadAvatar } from '../../utils/storageHelper';
import { updatePassword, reauthenticateUser, getCurrentUserId } from '../../utils/authHelper';
import { saveDeviceInfoIfChanged, saveDeviceInfo, updateDeviceLocation, updateDeviceIP } from '../../utils/deviceHelper';
import { syncCurrentUserFromRemote } from '../../data/async/userAsyncRepository';

export const useProfileViewModel = () => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const updateAvatar = async (userId, fileUri) => {
    setLoading(true);
    setError(null);
    try {
      const fileType = fileUri.toLowerCase().endsWith('.png')
        ? 'image/png'
        : 'image/jpeg';
      const photoUrl = await uploadAvatar(userId, fileUri, fileType);
      await updateUser(userId, { photoUrl });
      await syncCurrentUserFromRemote(userId).catch(() => {});
      setLoading(false);
      return { url: photoUrl };
    } catch (error) {
      setError(error.message);
      setLoading(false);
      throw error;
    }
  };

  const removeAvatar = async userId => {
    setLoading(true);
    setError(null);
    try {
      await updateUser(userId, { photoUrl: null });
      await syncCurrentUserFromRemote(userId).catch(() => {});
      setLoading(false);
      return true;
    } catch (error) {
      setError(error.message);
      setLoading(false);
      throw error;
    }
  };

  const checkUsernameAvailability = async (username, currentUserId = null) => {
    try {
      const user = await getUserByUsername(username);
      return !user || (currentUserId && user.id === currentUserId);
    } catch (error) {
      return false;
    }
  };

  const completeProfile = async (userId, profileData) => {
    setLoading(true);
    setError(null);
    try {
      await updateUser(userId, profileData);
      await syncCurrentUserFromRemote(userId).catch(() => {});
      setLoading(false);
      return true;
    } catch (error) {
      setError(error.message);
      setLoading(false);
      throw error;
    }
  };

  const changePassword = async (currentPassword, newPassword) => {
    setLoading(true);
    setError(null);
    try {
      await reauthenticateUser(currentPassword);
      await updatePassword(newPassword);
      setLoading(false);
      return true;
    } catch (error) {
      setError(error.message);
      setLoading(false);
      throw error;
    }
  };

  const getUserData = async userId => getUserById(userId);

  const getUserAvatarUrl = async userId => {
    try {
      const userData = await getUserById(userId);
      return userData?.photoUrl || null;
    } catch (error) {
      return null;
    }
  };

  const fetchUserDevices = async userId => {
    setLoading(true);
    setError(null);
    try {
      const devices = await getUserDevices(userId);
      setLoading(false);
      return devices;
    } catch (error) {
      setError(error.message);
      setLoading(false);
      return [];
    }
  };

  const removeUserDevice = async (userId, deviceId) => {
    setLoading(true);
    setError(null);
    try {
      await deleteUserDevice(userId, deviceId);
      setLoading(false);
      return true;
    } catch (error) {
      setError(error.message);
      setLoading(false);
      throw error;
    }
  };

  const removeAllOtherDevices = async (userId, currentDeviceId) => {
    setLoading(true);
    setError(null);
    try {
      const devices = await getUserDevices(userId);
      const otherDevices = devices.filter(device => device.id !== currentDeviceId);
      
      await Promise.all(
        otherDevices.map(device => deleteUserDevice(userId, device.id))
      );
      
      setLoading(false);
      return true;
    } catch (error) {
      setError(error.message);
      setLoading(false);
      throw error;
    }
  };

  const updateCurrentDeviceInfo = async (additionalInfo = {}) => {
    setLoading(true);
    setError(null);
    try {
      const userId = getCurrentUserId();
      if (!userId) {
        throw new Error('User not authenticated');
      }
      await saveDeviceInfoIfChanged(userId, additionalInfo);
      setLoading(false);
      return true;
    } catch (error) {
      setError(error.message);
      setLoading(false);
      throw error;
    }
  };

  const updateCurrentDeviceLocation = async (location) => {
    setError(null);
    try {
      const userId = getCurrentUserId();
      if (!userId) {
        throw new Error('User not authenticated');
      }
      await updateDeviceLocation(userId, location);
      return true;
    } catch (error) {
      setError(error.message);
      throw error;
    }
  };

  const updateCurrentDeviceIP = async (ipAddress) => {
    setError(null);
    try {
      const userId = getCurrentUserId();
      if (!userId) {
        throw new Error('User not authenticated');
      }
      await updateDeviceIP(userId, ipAddress);
      return true;
    } catch (error) {
      setError(error.message);
      throw error;
    }
  };

  const getUserStats = async (userId) => {
    setLoading(true);
    setError(null);
    try {
      if (!userId) {
        throw new Error('User ID is required');
      }

      const [hikes, followers, following] = await Promise.all([
        getHikesByUserId(userId),
        getFollowers(userId),
        getFollowing(userId),
      ]);

      const hikesCount = hikes.length;
      const followersCount = followers.length;
      const followingCount = following.length;

      const streak = calculateStreak(hikes);

      setLoading(false);
      return {
        hikesCount,
        followersCount,
        followingCount,
        streak,
      };
    } catch (error) {
      setError(error.message);
      setLoading(false);
      throw error;
    }
  };

  const fetchUserHikes = async (userId) => {
    setLoading(true);
    setError(null);
    try {
      if (!userId) {
        throw new Error('User ID is required');
      }
      const hikes = await getHikesByUserId(userId);
      const sortedHikes = hikes.sort((a, b) => {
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

  const deleteUserHike = async (hikeId, userId) => {
    setLoading(true);
    setError(null);
    try {
      if (!hikeId?.trim()) {
        throw new Error('Hike ID is required');
      }
      if (!userId?.trim()) {
        throw new Error('User ID is required');
      }
      await deleteHike(hikeId);
      const [updatedStats, updatedHikes] = await Promise.all([
        getUserStats(userId).catch(() => ({
          hikesCount: 0,
          followersCount: 0,
          followingCount: 0,
          streak: 0,
        })),
        fetchUserHikes(userId).catch(() => []),
      ]);
      setLoading(false);
      return { success: true, stats: updatedStats, hikes: updatedHikes };
    } catch (error) {
      setError(error.message);
      setLoading(false);
      throw error;
    }
  };

  const calculateStreak = (hikes) => {
    if (!hikes || hikes.length === 0) return 0;

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const hikeDates = new Set();
    hikes.forEach(hike => {
      if (hike.completedAt) {
        const completedDate = hike.completedAt.toDate ? hike.completedAt.toDate() : new Date(hike.completedAt);
        completedDate.setHours(0, 0, 0, 0);
        const dateKey = completedDate.toDateString();
        hikeDates.add(dateKey);
      }
    });

    if (hikeDates.size === 0) return 0;

    const todayKey = today.toDateString();
    if (!hikeDates.has(todayKey)) {
      return 0;
    }

    let streak = 0;
    let currentDate = new Date(today);

    while (true) {
      const dateKey = currentDate.toDateString();
      if (hikeDates.has(dateKey)) {
        streak++;
        currentDate.setDate(currentDate.getDate() - 1);
      } else {
        break;
      }
    }

    return streak;
  };

  const checkIsFollowing = async (currentUserId, targetUserId) => {
    try {
      const following = await getFollowing(currentUserId);
      return following.some(f => f.userId === targetUserId);
    } catch (error) {
      return false;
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
      const updatedStats = await getUserStats(targetUserId);
      setLoading(false);
      return { success: true, stats: updatedStats };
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
      const updatedStats = await getUserStats(targetUserId);
      setLoading(false);
      return { success: true, stats: updatedStats };
    } catch (error) {
      setError(error.message);
      setLoading(false);
      throw error;
    }
  };

  const fetchFollowers = async (userId) => {
    setLoading(true);
    setError(null);
    try {
      const followersList = await getFollowers(userId);
      const followersWithDetails = await Promise.all(
        followersList.map(async (follower) => {
          const userDetails = await getUserById(follower.userId);
          return {
            ...follower,
            ...userDetails,
          };
        })
      );
      setLoading(false);
      return followersWithDetails;
    } catch (error) {
      setError(error.message);
      setLoading(false);
      throw error;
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

  const isFollowing = async (currentUserId, targetUserId) => {
    try {
      const following = await getFollowing(currentUserId);
      return following.some(f => f.userId === targetUserId);
    } catch (error) {
      return false;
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

  const removeFollowerFromMyList = async (myUserId, followerIdToRemove) => {
    setLoading(true);
    setError(null);
    try {
      if (!myUserId?.trim()) {
        throw new Error('User ID is required');
      }
      if (!followerIdToRemove?.trim()) {
        throw new Error('Follower ID is required');
      }
      
      await Promise.all([
        removeFollower(myUserId, followerIdToRemove),
        removeFollowing(followerIdToRemove, myUserId),
      ]);
      
      setLoading(false);
      return { success: true };
    } catch (error) {
      setError(error.message);
      setLoading(false);
      throw error;
    }
  };

  return {
    loading,
    error,
    updateAvatar,
    removeAvatar,
    checkUsernameAvailability,
    completeProfile,
    changePassword,
    getUserData,
    getUserAvatarUrl,
    fetchUserDevices,
    removeUserDevice,
    removeAllOtherDevices,
    updateCurrentDeviceInfo,
    updateCurrentDeviceLocation,
    updateCurrentDeviceIP,
    getUserStats,
    fetchUserHikes,
    deleteUserHike,
    checkIsFollowing,
    followUser,
    unfollowUser,
    fetchFollowers,
    fetchFollowing,
    isFollowing,
    toggleLikeHike,
    addHikeComment,
    removeHikeComment,
    enrichCommentsWithUsers,
    enrichLikesWithUsers,
    removeFollowerFromMyList,
  };
};
