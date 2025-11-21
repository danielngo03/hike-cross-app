import * as userAsync from './userAsyncRepository';
import * as hikeAsync from './hikeAsyncRepository';
import * as userLocal from '../local/userLocalRepository';
import { isOnline, subscribeToNetworkChanges } from '../../utils/networkHelper';

let syncInterval = null;
let isSyncing = false;

export const performSync = async () => {
  if (isSyncing) {
    return;
  }

  const online = await isOnline();
  if (!online) {
    return;
  }

  isSyncing = true;

  try {
    const currentUser = await userLocal.getCurrentUser();
    if (!currentUser) {
      return {
        user: { synced: false, error: 'No current user' },
        schedules: { synced: 0, failed: 0 },
        total: { synced: 0, failed: 0 },
      };
    }

    const userSyncResult = await userAsync.syncCurrentUserFromRemote(currentUser.id);
    const scheduleSyncResult = await hikeAsync.syncSchedulesFromRemote(currentUser.id);
    const hikePushResult = await hikeAsync.syncLocalHikesToRemote(currentUser.id);

    const totalSynced = scheduleSyncResult.synced + hikePushResult.pushed;
    const totalFailed = scheduleSyncResult.failed + hikePushResult.failed;
    
      return {
        user: { synced: !!userSyncResult },
        schedules: scheduleSyncResult,
        hikes: hikePushResult,
        total: { synced: totalSynced, failed: totalFailed },
      };
  } catch (error) {
    return {
      user: { synced: false, error: error.message },
      schedules: { synced: 0, failed: 0 },
      total: { synced: 0, failed: 0 },
    };
  } finally {
    isSyncing = false;
  }
};

export const startAutoSync = (intervalMs = 30000) => {
  if (syncInterval) {
    return;
  }
  performSync();
  syncInterval = setInterval(() => {
    performSync();
  }, intervalMs);

  subscribeToNetworkChanges((isConnected, wasConnected) => {
    if (isConnected && !wasConnected) {
      performSync();
    }
  });
};

export const stopAutoSync = () => {
  if (syncInterval) {
    clearInterval(syncInterval);
    syncInterval = null;
  }
};

export const isSyncInProgress = () => {
  return isSyncing;
};
