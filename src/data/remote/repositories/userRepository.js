import firestore from '@react-native-firebase/firestore';
import database from '@react-native-firebase/database';
import {
  UserSchema,
  UserFollowerSchema,
  UserFollowingSchema,
  UserDeviceSchema,
  UserNotificationSchema,
} from '../schema/userSchema';

export const createUser = async (userId, userData = {}) => {
  try {
    if (!userId?.trim()) throw new Error('userId is required');

    await firestore().collection('users').doc(userId).set({
      ...UserSchema,
      ...userData,
      id: userId,
      createdAt: firestore.FieldValue.serverTimestamp(),
      updatedAt: null,
    });

    return true;
  } catch (error) {
    throw error;
  }
};

export const getUserById = async (userId) => {
  try {
    if (!userId?.trim()) return null;
    const doc = await firestore().collection('users').doc(userId).get();
    return doc.exists ? { id: userId, ...doc.data() } : null;
  } catch (error) {
    return null;
  }
};

export const getUserByEmail = async (email) => {
  try {
    if (!email?.trim()) return null;
    const snap = await firestore().collection('users').where('email', '==', email.trim()).get();
    if (snap.empty) return null;
    const doc = snap.docs[0];
    return { id: doc.id, ...doc.data() };
  } catch (error) {
    return null;
  }
};

export const getUserByUsername = async (username) => {
  try {
    if (!username?.trim()) return null;
    const snap = await firestore().collection('users').where('username', '==', username.trim()).get();
    if (snap.empty) return null;
    const doc = snap.docs[0];
    return { id: doc.id, ...doc.data() };
  } catch (error) {
    return null;
  }
};

export const searchUsers = async (queryStr) => {
  try {
    if (!queryStr?.trim()) return [];
    const lower = queryStr.toLowerCase();
    const snap = await firestore().collection('users').get();

    return snap.docs
      .map(doc => ({ id: doc.id, ...doc.data() }))
      .filter(user => {
        const display = (user.displayName || '').toLowerCase();
        const uname = (user.username || '').toLowerCase();
        return display.includes(lower) || uname.includes(lower);
      });
  } catch (error) {
    return [];
  }
};

export const updateUser = async (userId, updates = {}) => {
  try {
    if (!userId?.trim()) throw new Error('userId is required');
    await firestore().collection('users').doc(userId).update({
      ...updates,
      updatedAt: firestore.FieldValue.serverTimestamp(),
    });
    return true;
  } catch (error) {
    throw error;
  }
};

export const deleteUser = async (userId) => {
  try {
    if (!userId?.trim()) throw new Error('userId is required');
    await firestore().collection('users').doc(userId).delete();
    return true;
  } catch (error) {
    throw error;
  }
};

export const addFollower = async (targetUserId, followerId) => {
  try {
    await firestore()
      .collection('users')
      .doc(targetUserId)
      .collection('followers')
      .doc(followerId)
      .set({
        ...UserFollowerSchema,
        userId: followerId,
        createdAt: firestore.FieldValue.serverTimestamp(),
      });
    
    if (targetUserId && targetUserId !== followerId) {
      try {
        const followerUser = await getUserById(followerId);
        const followerName = followerUser?.displayName || followerUser?.username || 'Someone';
        
        await sendNotification(targetUserId, {
          title: 'New follower',
          body: `${followerName} started following you`,
          type: 'follow',
          relatedId: followerId,
          actorId: followerId,
          isRead: false,
        });
      } catch (notifError) {}
    }
    
    return true;
  } catch (error) {
    throw error;
  }
};

export const removeFollower = async (targetUserId, followerId) => {
  try {
    await firestore()
      .collection('users')
      .doc(targetUserId)
      .collection('followers')
      .doc(followerId)
      .delete();
    return true;
  } catch (error) {
    throw error;
  }
};

export const addFollowing = async (userId, followingId) => {
  try {
    await firestore()
      .collection('users')
      .doc(userId)
      .collection('following')
      .doc(followingId)
      .set({
        ...UserFollowingSchema,
        userId: followingId,
        createdAt: firestore.FieldValue.serverTimestamp(),
      });
    return true;
  } catch (error) {
    throw error;
  }
};

export const removeFollowing = async (userId, followingId) => {
  try {
    await firestore()
      .collection('users')
      .doc(userId)
      .collection('following')
      .doc(followingId)
      .delete();
    return true;
  } catch (error) {
    throw error;
  }
};

export const getFollowers = async userId => {
  try {
    const snap = await firestore()
      .collection('users')
      .doc(userId)
      .collection('followers')
      .get();
    return snap.docs.map(d => ({ id: d.id, ...d.data() }));
  } catch (error) {
    throw error;
  }
};

export const getFollowing = async userId => {
  try {
    const snap = await firestore()
      .collection('users')
      .doc(userId)
      .collection('following')
      .get();
    return snap.docs.map(d => ({ id: d.id, ...d.data() }));
  } catch (error) {
    throw error;
  }
};

export const upsertUserDevice = async (userId, deviceId, deviceData = {}) => {
  try {
    const existingDoc = await firestore()
      .collection('users')
      .doc(userId)
      .collection('devices')
      .doc(deviceId)
      .get();
    
    const isNewDevice = !existingDoc.exists;
    
    const updateData = {
      ...deviceData,
      id: deviceId,
    };
    
    if (isNewDevice) {
      updateData.createdAt = firestore.FieldValue.serverTimestamp();
      updateData.updatedAt = null;
    } else {
      updateData.updatedAt = firestore.FieldValue.serverTimestamp();
    }
    
    await firestore()
      .collection('users')
      .doc(userId)
      .collection('devices')
      .doc(deviceId)
      .set(updateData, { merge: true });
    return true;
  } catch (error) {
    throw error;
  }
};

export const getUserDevices = async userId => {
  try {
    const snap = await firestore()
      .collection('users')
      .doc(userId)
      .collection('devices')
      .get();
    return snap.docs.map(d => ({ id: d.id, ...d.data() }));
  } catch (error) {
    throw error;
  }
};

export const deleteUserDevice = async (userId, deviceId) => {
  try {
    await firestore()
      .collection('users')
      .doc(userId)
      .collection('devices')
      .doc(deviceId)
      .delete();
    return true;
  } catch (error) {
    throw error;
  }
};

export const sendNotification = async (userId, notificationData = {}) => {
  try {
    const ref = database().ref(`users/${userId}/notifications`).push();
    await ref.set({
      ...UserNotificationSchema,
      ...notificationData,
      id: ref.key,
      createdAt: database.ServerValue.TIMESTAMP,
    });
    return ref.key;
  } catch (error) {
    throw error;
  }
};

export const getNotifications = async userId => {
  try {
    const snap = await database().ref(`users/${userId}/notifications`).once('value');
    if (!snap.exists()) return [];
    const data = snap.val();
    return Object.keys(data).map(key => ({ id: key, ...data[key] }));
  } catch (error) {
    throw error;
  }
};

export const updateNotification = async (userId, notificationId, updates = {}) => {
  try {
    await database().ref(`users/${userId}/notifications/${notificationId}`).update(updates);
    return true;
  } catch (error) {
    throw error;
  }
};

export const deleteNotification = async (userId, notificationId) => {
  try {
    await database().ref(`users/${userId}/notifications/${notificationId}`).remove();
    return true;
  } catch (error) {
    throw error;
  }
};

export const subscribeToNotifications = (userId, callback) => {
  if (!userId?.trim()) {
    return () => {};
  }

  const notificationsRef = database().ref(`users/${userId}/notifications`);
  
  const listener = notificationsRef.on('value', (snapshot) => {
    try {
      if (!snapshot.exists()) {
        callback([]);
        return;
      }
      
      const data = snapshot.val();
      const notifications = Object.keys(data).map(key => ({
        id: key,
        ...data[key],
      }));
      
      const sortedNotifications = notifications.sort((a, b) => {
        const aTime = a.createdAt || 0;
        const bTime = b.createdAt || 0;
        return bTime - aTime;
      });
      
      callback(sortedNotifications);
    } catch (error) {
      callback([]);
    }
  });

  return () => {
    notificationsRef.off('value', listener);
  };
};
