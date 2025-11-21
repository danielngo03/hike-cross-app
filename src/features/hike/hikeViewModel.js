import { useState } from 'react';
import {
  createHike,
  getHikeById,
  getHikesByUserId,
  getPublicHikes,
  updateHike,
  deleteHike,
  likeHike,
  unlikeHike,
  addComment,
  deleteComment,
  createHikeSchedule,
  getScheduleById,
  getUpcomingSchedules,
  updateSchedule,
  deleteSchedule,
  completeSchedule,
  cancelSchedule,
} from '../../data/remote/repositories/hikeRepository';
import { getSchedulesByUserId } from '../../data/async/hikeAsyncRepository';
import { uploadHikeCover, uploadHikeMedia } from '../../utils/storageHelper';
import { getCurrentUserId } from '../../utils/authHelper';
import { validateHikeData, validateScheduleData } from './hikeValidator';
import { isOnline } from '../../utils/networkHelper';
import { saveHike as saveHikeLocal } from '../../data/local/hikeLocalRepository';
import { saveLocalMedia, saveLocalImage } from '../../utils/mediaCacheHelper';

export const useHikeViewModel = () => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [uploadProgress, setUploadProgress] = useState(0);

  const saveHike = async (hikeData) => {
    setLoading(true);
    setError(null);
    setUploadProgress(0);

    try {
      const userId = getCurrentUserId();
      if (!userId) throw new Error('User not authenticated');

      const validation = validateHikeData(hikeData);
      if (!validation.valid) {
        throw new Error(Object.values(validation.errors)[0]);
      }

      const online = await isOnline().catch(() => false);

      if (online) {
      const hikeId = await createHike({
        userId,
        title: hikeData.title,
        description: hikeData.description || '',
        trackingSegments: hikeData.trackingSegments || [],
        distance: hikeData.distance || 0,
        duration: hikeData.duration || '00:00:00',
        difficulty: hikeData.difficulty,
        visibility: hikeData.visibility,
        tags: hikeData.tags || [],
        coverImage: '',
        gallery: [],
        likes: [],
        comments: [],
        scheduleId: hikeData.scheduleId || null,
          createdAt: new Date(),
          updatedAt: new Date(),
          completedAt: new Date(),
      });

      let coverImageUrl = '';
      const galleryUrls = [];

      const uploadPromises = [];

      if (hikeData.coverImage?.uri) {
        uploadPromises.push(
          uploadHikeCover(userId, hikeId, hikeData.coverImage.uri, hikeData.coverImage.mime)
            .then(url => ({ type: 'cover', url }))
        );
      }

      if (hikeData.gallery && hikeData.gallery.length > 0) {
        hikeData.gallery.forEach((item, index) => {
          uploadPromises.push(
            uploadHikeMedia(userId, hikeId, item.uri, item.mime)
              .then(url => ({
                type: 'gallery',
                url,
                index,
                itemType: item.type,
                tags: item.tags || [],
              }))
          );
        });
      }

      if (uploadPromises.length > 0) {
        const results = await Promise.all(uploadPromises);

        results.forEach(result => {
          if (result.type === 'cover') {
            coverImageUrl = result.url;
          } else if (result.type === 'gallery') {
            galleryUrls[result.index] = {
              type: result.itemType,
              uri: result.url,
              tags: result.tags,
            };
          }
        });

        setUploadProgress(100);
      }

      await updateHike(hikeId, {
        coverImage: coverImageUrl,
        gallery: galleryUrls,
      }, true);

      if (hikeData.scheduleId) {
        await completeSchedule(hikeData.scheduleId, hikeId, userId);
      }

      setLoading(false);
      setUploadProgress(100);
      return { hikeId, success: true };
      }

      const localId = `local_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

      let localCover = null;
      if (hikeData.coverImage?.uri) {
        localCover = await saveLocalImage(hikeData.coverImage.uri).catch(() => null);
      }
      const localGallery = Array.isArray(hikeData.gallery)
        ? await Promise.all(
            hikeData.gallery.map(async (item) => {
              const savedUri = await saveLocalMedia(item.type, item.uri).catch(() => item.uri);
              return {
                type: item.type,
                uri: savedUri || item.uri,
                tags: item.tags || [],
              };
            })
          )
        : [];

      await saveHikeLocal({
        id: localId,
        userId,
        title: hikeData.title,
        description: hikeData.description || '',
        coverImage: localCover || '',
        gallery: localGallery,
        trackingSegments: hikeData.trackingSegments || [],
        distance: hikeData.distance || 0,
        duration: hikeData.duration || '00:00:00',
        difficulty: hikeData.difficulty,
        visibility: hikeData.visibility,
        tags: hikeData.tags || [],
        scheduleId: hikeData.scheduleId || null,
        createdAt: new Date(),
        updatedAt: new Date(),
        completedAt: new Date(),
        syncedAt: null,
      });

      setLoading(false);
      setUploadProgress(100);
      return { hikeId: localId, success: true, offline: true };
    } catch (error) {
      try {
        const userId = getCurrentUserId();
        const localId = `local_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
        let localCover = null;
        if (hikeData.coverImage?.uri) {
          localCover = await saveLocalImage(hikeData.coverImage.uri).catch(() => null);
        }
        const localGallery = Array.isArray(hikeData.gallery)
          ? await Promise.all(
              hikeData.gallery.map(async (item) => {
                const savedUri = await saveLocalMedia(item.type, item.uri).catch(() => item.uri);
                return {
                  type: item.type,
                  uri: savedUri || item.uri,
                  tags: item.tags || [],
                };
              })
            )
          : [];
        await saveHikeLocal({
          id: localId,
          userId,
          title: hikeData.title,
          description: hikeData.description || '',
          coverImage: localCover || '',
          gallery: localGallery,
          trackingSegments: hikeData.trackingSegments || [],
          distance: hikeData.distance || 0,
          duration: hikeData.duration || '00:00:00',
          difficulty: hikeData.difficulty,
          visibility: hikeData.visibility,
          tags: hikeData.tags || [],
          scheduleId: hikeData.scheduleId || null,
          createdAt: new Date(),
          updatedAt: new Date(),
          completedAt: new Date(),
          syncedAt: null,
        });
        setLoading(false);
        setUploadProgress(100);
        return { hikeId: localId, success: true, offline: true };
      } catch (fallbackErr) {
      setError(error.message);
      setLoading(false);
      throw error;
      }
    }
  };

  const fetchHikeById = async (hikeId) => {
    setLoading(true);
    setError(null);
    try {
      const hike = await getHikeById(hikeId);
      setLoading(false);
      return hike;
    } catch (error) {
      setError(error.message);
      setLoading(false);
      return null;
    }
  };

  const fetchUserHikes = async (userId) => {
    setLoading(true);
    setError(null);
    try {
      const hikes = await getHikesByUserId(userId);
      setLoading(false);
      return hikes;
    } catch (error) {
      setError(error.message);
      setLoading(false);
      return [];
    }
  };

  const fetchPublicHikes = async (limit = 20) => {
    setLoading(true);
    setError(null);
    try {
      const hikes = await getPublicHikes(limit);
      setLoading(false);
      return hikes;
    } catch (error) {
      setError(error.message);
      setLoading(false);
      return [];
    }
  };

  const updateHikeData = async (hikeId, updates) => {
    setLoading(true);
    setError(null);
    try {
      await updateHike(hikeId, updates);
      setLoading(false);
      return true;
    } catch (error) {
      setError(error.message);
      setLoading(false);
      throw error;
    }
  };

  const removeHike = async (hikeId) => {
    setLoading(true);
    setError(null);
    try {
      await deleteHike(hikeId);
      setLoading(false);
      return true;
    } catch (error) {
      setError(error.message);
      setLoading(false);
      throw error;
    }
  };

  const toggleLike = async (hikeId, isLiked) => {
    setError(null);
    try {
      const userId = getCurrentUserId();
      if (!userId) throw new Error('User not authenticated');

      if (isLiked) {
        await unlikeHike(hikeId, userId);
      } else {
        await likeHike(hikeId, userId);
      }
      return true;
    } catch (error) {
      setError(error.message);
      throw error;
    }
  };

  const postComment = async (hikeId, content) => {
    setError(null);
    try {
      const userId = getCurrentUserId();
      if (!userId) throw new Error('User not authenticated');

      if (!content || content.trim() === '') {
        throw new Error('Comment cannot be empty');
      }

      await addComment(hikeId, {
        userId,
        content: content.trim(),
      });
      return true;
    } catch (error) {
      setError(error.message);
      throw error;
    }
  };

  const removeComment = async (hikeId, comment) => {
    setError(null);
    try {
      await deleteComment(hikeId, comment);
      return true;
    } catch (error) {
      setError(error.message);
      throw error;
    }
  };

  const createSchedule = async (scheduleData) => {
    setLoading(true);
    setError(null);
    try {
      const userId = getCurrentUserId();

      if (!userId) {
        throw new Error('User not authenticated. Please login first.');
      }

      const validation = validateScheduleData(scheduleData);

      if (!validation.valid) {
        throw new Error(Object.values(validation.errors)[0]);
      }

      const scheduleId = await createHikeSchedule({
        userId,
        ...scheduleData,
      });

      setLoading(false);
      return { scheduleId, success: true };
    } catch (error) {
      setError(error.message);
      setLoading(false);
      throw error;
    }
  };

  const fetchScheduleById = async (scheduleId) => {
    setLoading(true);
    setError(null);
    try {
      const userId = getCurrentUserId();
      const schedule = await getScheduleById(scheduleId, userId);
      setLoading(false);
      return schedule;
    } catch (error) {
      setError(error.message);
      setLoading(false);
      return null;
    }
  };

  const fetchUserSchedules = async (userId) => {
    setLoading(true);
    setError(null);
    try {
      const resolvedUserId = userId || getCurrentUserId();
      if (!resolvedUserId) {
        throw new Error('User not authenticated');
      }
      const schedules = await getSchedulesByUserId(resolvedUserId);
      setLoading(false);
      return schedules;
    } catch (error) {
      setError(error.message);
      setLoading(false);
      return [];
    }
  };

  const fetchUpcomingSchedules = async (userId) => {
    setLoading(true);
    setError(null);
    try {
      const resolvedUserId = userId || getCurrentUserId();
      if (!resolvedUserId) {
        throw new Error('User not authenticated');
      }
      const schedules = await getUpcomingSchedules(resolvedUserId);
      setLoading(false);
      return schedules;
    } catch (error) {
      setError(error.message);
      setLoading(false);
      return [];
    }
  };

  const getSchedulesByStatus = async (userId, status) => {
    setError(null);
    try {
      const resolvedUserId = userId || getCurrentUserId();
      if (!resolvedUserId) {
        throw new Error('User not authenticated');
      }
      const schedules = await getSchedulesByUserId(resolvedUserId);
      return schedules.filter(schedule => schedule.status === status);
    } catch (error) {
      setError(error.message);
      return [];
    }
  };

  const updateScheduleData = async (scheduleId, updates) => {
    setLoading(true);
    setError(null);
    try {
      const userId = getCurrentUserId();
      if (!userId) {
        throw new Error('User not authenticated');
      }
      await updateSchedule(scheduleId, updates, userId);
      setLoading(false);
      return true;
    } catch (error) {
      setError(error.message);
      setLoading(false);
      throw error;
    }
  };

  const removeSchedule = async (scheduleId) => {
    setLoading(true);
    setError(null);
    try {
      const userId = getCurrentUserId();
      if (!userId) {
        throw new Error('User not authenticated');
      }
      await deleteSchedule(scheduleId, userId);
      setLoading(false);
      return true;
    } catch (error) {
      setError(error.message);
      setLoading(false);
      throw error;
    }
  };

  const cancelScheduleData = async (scheduleId) => {
    setLoading(true);
    setError(null);
    try {
      const userId = getCurrentUserId();
      if (!userId) {
        throw new Error('User not authenticated');
      }
      await cancelSchedule(scheduleId, userId);
      setLoading(false);
      return true;
    } catch (error) {
      setError(error.message);
      setLoading(false);
      throw error;
    }
  };

  return {
    loading,
    error,
    uploadProgress,
    saveHike,
    fetchHikeById,
    fetchUserHikes,
    fetchPublicHikes,
    updateHikeData,
    removeHike,
    toggleLike,
    postComment,
    removeComment,
    createSchedule,
    fetchScheduleById,
    fetchUserSchedules,
    fetchUpcomingSchedules,
    getSchedulesByStatus,
    updateSchedule: updateScheduleData,
    deleteSchedule: removeSchedule,
    cancelScheduleData,
  };
};
