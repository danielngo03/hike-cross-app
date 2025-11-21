import * as userRemote from '../remote/repositories/userRepository';
import * as userLocal from '../local/userLocalRepository';
import { isOnline } from '../../utils/networkHelper';
import { cacheAvatarToFile } from '../../utils/mediaCacheHelper';

export const getUserById = async (userId) => {
  try {
    const online = await isOnline();
    const currentUser = await userLocal.getCurrentUser();
    const isCurrentUser = currentUser && currentUser.id === userId;

    if (online) {
      const remoteUser = await userRemote.getUserById(userId);
      if (remoteUser && isCurrentUser) {
        let localPhoto = null;
        try {
          if (remoteUser.photoUrl) {
            localPhoto = await cacheAvatarToFile(userId, remoteUser.photoUrl);
          }
        } catch {}
        const toSave = {
          ...remoteUser,
          photoUrl: localPhoto || remoteUser.photoUrl || null,
        };
        await userLocal.saveCurrentUser(toSave);
      }
      
      return remoteUser;
    }

    if (isCurrentUser) {
      return currentUser;
    }
    return null;
  } catch (error) {
    const currentUser = await userLocal.getCurrentUser();
    if (currentUser && currentUser.id === userId) {
      return currentUser;
    }
    return null;
  }
};

export const saveCurrentUserToLocal = async (userData) => {
  try {
    await userLocal.saveCurrentUser(userData);
    return true;
  } catch (error) {
    throw error;
  }
};

export const syncCurrentUserFromRemote = async (userId) => {
  try {
    const online = await isOnline();
    if (!online) {
      return null;
    }

    const remoteUser = await userRemote.getUserById(userId);
    if (remoteUser) {
      let localPhoto = null;
      try {
        if (remoteUser.photoUrl) {
          localPhoto = await cacheAvatarToFile(userId, remoteUser.photoUrl);
        }
      } catch {}
      const toSave = {
        ...remoteUser,
        photoUrl: localPhoto || remoteUser.photoUrl || null,
      };
      await userLocal.saveCurrentUser(toSave);
      return remoteUser;
    }

    return null;
  } catch (error) {
    return null;
  }
};

export const updateCurrentUser = async (userId, updates = {}) => {
  try {
    const online = await isOnline();
    if (!online) {
      throw new Error('No internet connection');
    }
    await userRemote.updateUser(userId, updates);
    await syncCurrentUserFromRemote(userId);
    return await userLocal.getCurrentUser();
  } catch (error) {
    throw error;
  }
};
