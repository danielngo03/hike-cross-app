import { useState, useCallback } from 'react';
import {
  getPublicHikes,
  getHikesByUserId,
  getHikeById,
} from '../../data/remote/repositories/hikeRepository';
import { getFollowing } from '../../data/remote/repositories/userRepository';
import { getCurrentUserId } from '../../utils/authHelper';
import { validateMapBounds } from './mapValidator';

export const useMapViewModel = () => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [hikes, setHikes] = useState([]);
  const [followingMap, setFollowingMap] = useState(new Map());

  const canViewHike = useCallback((hike, currentUserId, followingSet = null) => {
    if (!hike || !hike.visibility) return false;

    if (hike.visibility === 'public') {
      return true;
    }

    if (hike.visibility === 'private') {
      return hike.userId === currentUserId;
    }

    if (hike.visibility === 'followers') {
      if (hike.userId === currentUserId) {
        return true;
      }

      const isFollowing = (followingSet && typeof followingSet.has === 'function' && followingSet.has(hike.userId))
        || followingMap.get(hike.userId) === true;
      return isFollowing;
    }

    return false;
  }, [followingMap]);

  const fetchHikesForMap = useCallback(async (bounds = null) => {
    setLoading(true);
    setError(null);

    try {
      const currentUserId = getCurrentUserId();

      const publicHikes = await getPublicHikes(200);

      const userHikes = currentUserId ? await getHikesByUserId(currentUserId) : [];

      let followingHikes = [];
      let followingUserIdSet = new Set();
      if (currentUserId) {
        try {
          const followingList = await getFollowing(currentUserId);
          const followingUserIds = followingList.map(f => f.userId);
          followingUserIdSet = new Set(followingUserIds);
          
          const followingHikesPromises = followingUserIds.map(userId => 
            getHikesByUserId(userId).catch(() => [])
          );
          const followingHikesArrays = await Promise.all(followingHikesPromises);
          followingHikes = followingHikesArrays.flat();
          
          if (followingUserIds.length > 0) {
            const newMap = new Map();
            followingUserIds.forEach(userId => {
              newMap.set(userId, true);
            });
            setFollowingMap(prev => {
              const merged = new Map(prev);
              newMap.forEach((value, key) => merged.set(key, value));
              return merged;
            });
          }
        } catch (error) {}
      }

      const allHikesMap = new Map();
      [...publicHikes, ...userHikes, ...followingHikes].forEach(hike => {
        if (!allHikesMap.has(hike.id)) {
          allHikesMap.set(hike.id, hike);
        }
      });

      const filteredHikes = Array.from(allHikesMap.values()).filter(hike => {
        return canViewHike(hike, currentUserId, followingUserIdSet);
      });

      let finalHikes = filteredHikes;
      if (bounds && validateMapBounds(bounds).valid) {
        finalHikes = filteredHikes.filter(hike => {
          if (!hike.trackingSegments || hike.trackingSegments.length === 0) {
            return false;
          }

          return hike.trackingSegments.some(point => {
            let lat, lng;
            
            if (Array.isArray(point)) {
              lng = point[0];
              lat = point[1];
            } else {
              lat = point.latitude || point.lat;
              lng = point.longitude || point.lng;
            }

            if (typeof lat !== 'number' || typeof lng !== 'number') {
              return false;
            }

            return (
              lat >= bounds.southWest.latitude &&
              lat <= bounds.northEast.latitude &&
              lng >= bounds.southWest.longitude &&
              lng <= bounds.northEast.longitude
            );
          });
        });
      }

      setHikes(finalHikes);
      setLoading(false);
      return finalHikes;
    } catch (error) {
      setError(error.message);
      setLoading(false);
      return [];
    }
  }, [canViewHike]);

  const refreshHikesOnCameraMove = useCallback(async (bounds) => {
    if (!bounds) return;
    
    const validation = validateMapBounds(bounds);
    if (!validation.valid) {
      return;
    }

    await fetchHikesForMap(bounds);
  }, [fetchHikesForMap]);

  const convertTrackingSegmentsToGeoJSON = useCallback((trackingSegments) => {
    if (!trackingSegments || trackingSegments.length === 0) {
      return null;
    }

    const coordinates = trackingSegments.map((point, idx) => {
      try {
        if (Array.isArray(point)) {
          if (point.length >= 2 && typeof point[0] === 'number' && typeof point[1] === 'number') {
            return point;
          }
        } else if (point && typeof point === 'object') {
          if (point.longitude !== undefined && point.latitude !== undefined) {
            const lng = typeof point.longitude === 'number' ? point.longitude : parseFloat(point.longitude);
            const lat = typeof point.latitude === 'number' ? point.latitude : parseFloat(point.latitude);
            if (!isNaN(lng) && !isNaN(lat)) {
              return [lng, lat];
            }
          } else if (point.lng !== undefined && point.lat !== undefined) {
            const lng = typeof point.lng === 'number' ? point.lng : parseFloat(point.lng);
            const lat = typeof point.lat === 'number' ? point.lat : parseFloat(point.lat);
            if (!isNaN(lng) && !isNaN(lat)) {
              return [lng, lat];
            }
          }
        }
        return null;
      } catch (error) {
        return null;
      }
    }).filter(coord => coord !== null && coord.length === 2);

    if (coordinates.length < 2) {
      return null;
    }

    const geoJSON = {
      type: 'Feature',
      geometry: {
        type: 'LineString',
        coordinates,
      },
      properties: {},
    };

    return geoJSON;
  }, []);

  const fetchHikeById = useCallback(async (hikeId) => {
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
  }, []);

  return {
    loading,
    error,
    hikes,
    fetchHikesForMap,
    refreshHikesOnCameraMove,
    convertTrackingSegmentsToGeoJSON,
    fetchHikeById,
    canViewHike,
  };
};
