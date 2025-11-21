import * as hikeRemote from '../remote/repositories/hikeRepository';
import * as hikeLocal from '../local/hikeLocalRepository';
import * as userLocal from '../local/userLocalRepository';
import { isOnline } from '../../utils/networkHelper';

export const syncLocalHikesToRemote = async (userId) => {
  try {
    const online = await isOnline();
    if (!online) {
      return { pushed: 0, failed: 0 };
    }

    const currentUser = await userLocal.getCurrentUser();
    if (!currentUser || currentUser.id !== userId) {
      return { pushed: 0, failed: 0 };
    }

    const pending = await hikeLocal.getPendingHikesByUserId(userId);
    if (!pending || pending.length === 0) {
      return { pushed: 0, failed: 0 };
    }

    let pushed = 0;
    let failed = 0;

    for (const localHike of pending) {
      try {
        await hikeRemote.createHike({
          userId: localHike.userId,
          title: localHike.title,
          description: localHike.description || '',
          trackingSegments: localHike.trackingSegments || [],
          distance: localHike.distance || 0,
          duration: localHike.duration || '00:00:00',
          difficulty: localHike.difficulty || '',
          visibility: localHike.visibility || 'public',
          tags: localHike.tags || [],
          coverImage: localHike.coverImage || '',
          gallery: Array.isArray(localHike.gallery) ? localHike.gallery : [],
          scheduleId: localHike.scheduleId || null,
          likes: [],
          comments: [],
          createdAt: localHike.createdAt || null,
          updatedAt: localHike.updatedAt || null,
          completedAt: localHike.completedAt || null,
        });

        await hikeLocal.deleteLocalHike(localHike.id).catch(() => {});
        pushed++;
      } catch (error) {
        failed++;
      }
    }

    return { pushed, failed };
  } catch (error) {
    return { pushed: 0, failed: 0 };
  }
};

export const getSchedulesByUserId = async (userId) => {
  try {
    const online = await isOnline();
    const currentUser = await userLocal.getCurrentUser();
    const isCurrentUser = currentUser && currentUser.id === userId;

    if (online) {
      const remoteSchedules = await hikeRemote.getSchedulesByUserId(userId);
      const scheduledSchedules = remoteSchedules.filter(s => s.status === 'scheduled');
      
      if (isCurrentUser) {
        for (const schedule of scheduledSchedules) {
          await hikeLocal.saveHikeSchedule(schedule);
        }
      }
      
      return scheduledSchedules;
    }

    if (isCurrentUser) {
      return await hikeLocal.getHikeSchedulesByUserId(userId);
    }
    return [];
  } catch (error) {
    const currentUser = await userLocal.getCurrentUser();
    if (currentUser && currentUser.id === userId) {
      return await hikeLocal.getHikeSchedulesByUserId(userId);
    }
    return [];
  }
};

export const syncSchedulesFromRemote = async (userId) => {
  try {
    const online = await isOnline();
    if (!online) {
      return { synced: 0, failed: 0 };
    }

    const currentUser = await userLocal.getCurrentUser();
    if (!currentUser || currentUser.id !== userId) {
      return { synced: 0, failed: 0 };
    }

    const remoteSchedules = await hikeRemote.getSchedulesByUserId(userId);
    const scheduledSchedules = remoteSchedules.filter(s => s.status === 'scheduled');
    
    let synced = 0;
    let failed = 0;

    for (const schedule of scheduledSchedules) {
      try {
        await hikeLocal.saveHikeSchedule(schedule);
        synced++;
      } catch (error) {
        failed++;
      }
    }

    return { synced, failed };
  } catch (error) {
    return { synced: 0, failed: 0 };
  }
};

export const getScheduleById = async (scheduleId) => {
  try {
    const online = await isOnline();

    if (online) {
      const remoteSchedule = await hikeRemote.getScheduleById(scheduleId);
      return remoteSchedule;
    }

    return null;
  } catch (error) {
    return null;
  }
};
