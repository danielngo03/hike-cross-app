import firestore from '@react-native-firebase/firestore';
import database from '@react-native-firebase/database';
import { getCurrentUserId } from '../../../utils/authHelper';
import { HikeSchema, HikeScheduleSchema } from '../schema/hikeSchema';
import { sendNotification, getUserById } from './userRepository';

export const createHike = async (hikeData = {}) => {
  try {
    const hikeRef = firestore().collection('hikes').doc();
    const toFsTs = (val) => {
      try {
        if (!val) return null;
        if (val.toDate) return val;
        if (val instanceof Date) return firestore.Timestamp.fromDate(val);
        const parsed = new Date(val);
        if (!Number.isNaN(parsed.getTime())) {
          return firestore.Timestamp.fromDate(parsed);
        }
      } catch {}
      return null;
    };

    const createdAt = toFsTs(hikeData.createdAt) || firestore.FieldValue.serverTimestamp();
    const updatedAt = toFsTs(hikeData.updatedAt) || null;
    const completedAt = toFsTs(hikeData.completedAt) || firestore.FieldValue.serverTimestamp();

    const payload = {
      ...HikeSchema,
      ...hikeData,
      id: hikeRef.id,
      createdAt,
      updatedAt,
      completedAt,
    };

    await hikeRef.set(payload);
    return hikeRef.id;
  } catch (error) {
    throw error;
  }
};

export const getHikeById = async (hikeId) => {
  try {
    if (!hikeId?.trim()) return null;
    const doc = await firestore().collection('hikes').doc(hikeId).get();
    return doc.exists ? { id: hikeId, ...doc.data() } : null;
  } catch (error) {
    return null;
  }
};

export const getHikesByUserId = async (userId) => {
  if (!userId?.trim()) {
    return [];
  }
  
  const currentUserId = getCurrentUserId();
  const isOwnProfile = currentUserId && currentUserId.trim() === userId.trim();
  
  try {
    if (isOwnProfile) {
      let snap;
      try {
        snap = await firestore()
          .collection('hikes')
          .where('userId', '==', userId)
          .orderBy('completedAt', 'desc')
          .get();
      } catch (error) {
        if (error.code === 'failed-precondition' || error.code === 'firestore/failed-precondition' || 
            error.message?.includes('index') || error.message?.includes('Index')) {
          snap = await firestore()
            .collection('hikes')
            .where('userId', '==', userId)
            .get();
        } else {
          throw error;
        }
      }
      return snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    }
    
    const allHikes = [];
    
    try {
      let publicSnap;
      try {
        publicSnap = await firestore()
          .collection('hikes')
          .where('userId', '==', userId)
          .where('visibility', '==', 'public')
          .orderBy('completedAt', 'desc')
          .get();
      } catch (error) {
        if (error.code === 'failed-precondition' || error.code === 'firestore/failed-precondition' || 
            error.message?.includes('index') || error.message?.includes('Index')) {
          publicSnap = await firestore()
            .collection('hikes')
            .where('userId', '==', userId)
            .where('visibility', '==', 'public')
            .get();
        } else {
          throw error;
        }
      }
      const publicHikes = publicSnap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      allHikes.push(...publicHikes);
    } catch (error) {}
    
    if (currentUserId) {
      try {
        const followingDoc = await firestore()
          .collection('users')
          .doc(userId)
          .collection('followers')
          .doc(currentUserId)
          .get();
        
        if (followingDoc.exists) {
          try {
          let followersSnap;
          try {
            followersSnap = await firestore()
              .collection('hikes')
              .where('userId', '==', userId)
              .where('visibility', '==', 'followers')
              .orderBy('completedAt', 'desc')
              .get();
          } catch (error) {
            if (error.code === 'failed-precondition' || error.code === 'firestore/failed-precondition' || 
                error.message?.includes('index') || error.message?.includes('Index')) {
              followersSnap = await firestore()
                .collection('hikes')
                .where('userId', '==', userId)
                .where('visibility', '==', 'followers')
                .get();
            } else {
              throw error;
            }
          }
          const followersHikes = followersSnap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
          allHikes.push(...followersHikes);
      } catch (error) {}
        }
      } catch (error) {}
    }
    
    allHikes.sort((a, b) => {
      const aDate = a.completedAt?.toDate ? a.completedAt.toDate() : (a.completedAt ? new Date(a.completedAt) : new Date(0));
      const bDate = b.completedAt?.toDate ? b.completedAt.toDate() : (b.completedAt ? new Date(b.completedAt) : new Date(0));
      return bDate.getTime() - aDate.getTime();
    });
    
    return allHikes;
  } catch (error) {
    return [];
  }
};

export const getPublicHikes = async (limit = 20) => {
  try {
    const snap = await firestore()
      .collection('hikes')
      .where('visibility', '==', 'public')
      .orderBy('createdAt', 'desc')
      .limit(limit)
      .get();
    const hikes = snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    return hikes;
  } catch (error) {
    if (error.code === 'failed-precondition' || error.code === 'firestore/failed-precondition' || 
        error.message?.includes('index') || error.message?.includes('Index')) {
    }
    try {
      const snap = await firestore()
        .collection('hikes')
        .where('visibility', '==', 'public')
        .limit(limit)
        .get();
      const hikes = snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      return hikes;
    } catch (retryError) {
      return [];
    }
  }
};

export const updateHike = async (hikeId, updates = {}, skipUpdatedAt = false) => {
  try {
    if (!hikeId?.trim()) throw new Error('hikeId is required');
    const updateData = { ...updates };
    if (!skipUpdatedAt) {
      updateData.updatedAt = firestore.FieldValue.serverTimestamp();
    }
    await firestore()
      .collection('hikes')
      .doc(hikeId)
      .update(updateData);
    return true;
  } catch (error) {
    throw error;
  }
};

export const deleteHike = async (hikeId) => {
  try {
    if (!hikeId?.trim()) throw new Error('hikeId is required');
    await firestore().collection('hikes').doc(hikeId).delete();
    return true;
  } catch (error) {
    throw error;
  }
};

export const likeHike = async (hikeId, userId) => {
  try {
    if (!hikeId?.trim() || !userId?.trim()) throw new Error('hikeId and userId are required');
    
    const hikeRef = firestore().collection('hikes').doc(hikeId);
    const hikeDoc = await hikeRef.get();
    
    if (!hikeDoc.exists) {
      throw new Error('Hike not found');
    }
    
    const hike = hikeDoc.data();
    const hikeOwnerId = hike.userId;
    
    await hikeRef.update({
      likes: firestore.FieldValue.arrayUnion(userId),
      updatedAt: firestore.FieldValue.serverTimestamp(),
    });
    
    if (hikeOwnerId && hikeOwnerId !== userId) {
      try {
        const likerUser = await getUserById(userId);
        const likerName = likerUser?.displayName || likerUser?.username || 'Someone';
        const hikeTitle = hike.title || 'your hike';
        
        await sendNotification(hikeOwnerId, {
          title: 'New like',
          body: `${likerName} liked ${hikeTitle}`,
          type: 'like',
          relatedId: hikeId,
          actorId: userId,
          isRead: false,
        });
      } catch (notifError) {}
    }
    
    return true;
  } catch (error) {
    throw error;
  }
};

export const unlikeHike = async (hikeId, userId) => {
  try {
    if (!hikeId?.trim() || !userId?.trim()) throw new Error('hikeId and userId are required');
    
    const hikeRef = firestore().collection('hikes').doc(hikeId);
    const hikeDoc = await hikeRef.get();
    
    if (!hikeDoc.exists) {
      throw new Error('Hike not found');
    }
    
    await hikeRef.update({
      likes: firestore.FieldValue.arrayRemove(userId),
      updatedAt: firestore.FieldValue.serverTimestamp(),
    });
    
    return true;
  } catch (error) {
    throw error;
  }
};

export const addComment = async (hikeId, commentData = {}) => {
  try {
    if (!hikeId?.trim()) throw new Error('hikeId is required');
    if (!commentData.userId?.trim()) throw new Error('userId is required');
    if (!commentData.content?.trim()) throw new Error('content is required');
    
    const hikeRef = firestore().collection('hikes').doc(hikeId);
    const hikeDoc = await hikeRef.get();
    
    if (!hikeDoc.exists) {
      throw new Error('Hike not found');
    }
    
    const hike = hikeDoc.data();
    const hikeOwnerId = hike.userId;
    const commenterId = commentData.userId.trim();
    
    const currentComments = hike.comments || [];
    
    const newComment = {
      userId: commenterId,
      content: commentData.content.trim(),
      createdAt: firestore.Timestamp.fromDate(new Date()),
    };
    
    const updatedComments = [...currentComments, newComment];
    
    await hikeRef.update({
      comments: updatedComments,
      updatedAt: firestore.FieldValue.serverTimestamp(),
    });
    
    if (hikeOwnerId && hikeOwnerId !== commenterId) {
      try {
        const commenterUser = await getUserById(commenterId);
        const commenterName = commenterUser?.displayName || commenterUser?.username || 'Someone';
        const hikeTitle = hike.title || 'your hike';
        
        await sendNotification(hikeOwnerId, {
          title: 'New comment',
          body: `${commenterName} commented on ${hikeTitle}`,
          type: 'comment',
          relatedId: hikeId,
          actorId: commenterId,
          isRead: false,
        });
      } catch (notifError) {}
    }
    
    return true;
  } catch (error) {
    const errorCode = error.code || error.message?.match(/permission/i) ? 'PERMISSION_DENIED' : null;
    if (errorCode === 'permission-denied' || errorCode === 'PERMISSION_DENIED' || error.message?.includes('permission')) {
      throw new Error('Permission denied: Check Firestore rules. Make sure rules are deployed.');
    }
    throw error;
  }
};

export const deleteComment = async (hikeId, comment) => {
  try {
    if (!hikeId?.trim()) throw new Error('hikeId is required');
    if (!comment) throw new Error('comment is required');
    
    const hikeRef = firestore().collection('hikes').doc(hikeId);
    const hikeDoc = await hikeRef.get();
    
    if (!hikeDoc.exists) {
      throw new Error('Hike not found');
    }
    
    const currentComments = hikeDoc.data().comments || [];
    
    const filteredComments = currentComments.filter(c => {
      if (c.userId !== comment.userId || c.content !== comment.content) {
        return true;
      }
      
      if (comment.createdAt && c.createdAt) {
        const commentTime = comment.createdAt.toDate ? comment.createdAt.toDate().getTime() : 
                           (comment.createdAt.seconds ? comment.createdAt.seconds * 1000 : 0);
        const cTime = c.createdAt.toDate ? c.createdAt.toDate().getTime() : 
                     (c.createdAt.seconds ? c.createdAt.seconds * 1000 : 0);
        
        if (Math.abs(commentTime - cTime) < 2000) {
          return false;
        }
      }
      
      return false;
    });
    
    await hikeRef.update({
      comments: filteredComments,
      updatedAt: firestore.FieldValue.serverTimestamp(),
    });
    
    return true;
  } catch (error) {
    throw error;
  }
};

const parseReminderTime = (reminderTime) => {
  if (!reminderTime || reminderTime === 'none') return 0;
  if (reminderTime.endsWith('m')) {
    return parseInt(reminderTime.replace('m', ''), 10) || 0;
  }
  if (reminderTime.endsWith('h')) {
    return (parseInt(reminderTime.replace('h', ''), 10) || 0) * 60;
  }
  return 0;
};

export const createHikeSchedule = async (scheduleData = {}) => {
  try {
    const userId = (scheduleData.userId || getCurrentUserId() || '').trim();
    if (!userId) {
      throw new Error('User ID is required to create a schedule');
    }

    const scheduleRef = firestore().collection('hikeSchedules').doc();
    const basePayload = {
      userId,
      startPoint: scheduleData.startPoint || HikeScheduleSchema.startPoint,
      destinationPoint: scheduleData.destinationPoint || HikeScheduleSchema.destinationPoint,
      distance: scheduleData.distance || 0,
      duration: scheduleData.duration || 0,
      scheduledDate: scheduleData.scheduledDate || null,
      reminderTime: scheduleData.reminderTime || 'none',
      parkingLocation: scheduleData.parkingLocation || HikeScheduleSchema.parkingLocation,
      status: 'scheduled',
      completedHikeId: null,
      createdAt: firestore.FieldValue.serverTimestamp(),
      updatedAt: null,
    };

    const documentPayload = {
      ...basePayload,
      id: scheduleRef.id,
    };

    await scheduleRef.set(documentPayload);

    try {
      await firestore()
        .collection('users')
        .doc(userId)
        .collection('hikeSchedules')
        .doc(scheduleRef.id)
        .set(documentPayload);
    } catch (nestedError) {}

    if (basePayload.reminderTime && basePayload.reminderTime !== 'none' && basePayload.scheduledDate) {
      try {
        const scheduledDate = basePayload.scheduledDate.toDate ? basePayload.scheduledDate.toDate() : new Date(basePayload.scheduledDate);
        const reminderMinutes = parseReminderTime(basePayload.reminderTime);
        const reminderTime = new Date(scheduledDate.getTime() - reminderMinutes * 60000);
        
        if (reminderTime.getTime() > Date.now()) {
          const reminderRef = database().ref(`users/${userId}/hikeScheduleReminders`).push();
          await reminderRef.set({
            scheduleId: scheduleRef.id,
            scheduledDate: scheduledDate.getTime(),
            reminderTime: reminderTime.getTime(),
            reminderTimeString: basePayload.reminderTime,
            startPoint: basePayload.startPoint,
            destinationPoint: basePayload.destinationPoint,
            createdAt: database.ServerValue.TIMESTAMP,
          });
        }
      } catch (reminderError) {}
    }

    return scheduleRef.id;
  } catch (error) {
    throw error;
  }
};

export const getScheduleById = async (scheduleId, userIdParam) => {
  try {
    if (!scheduleId?.trim()) return null;

    const rootDoc = await firestore().collection('hikeSchedules').doc(scheduleId).get();
    if (rootDoc.exists) {
      return { id: scheduleId, ...rootDoc.data() };
    }

    const userId = (userIdParam || getCurrentUserId() || '').trim();
    if (!userId) return null;

    const nestedDoc = await firestore()
      .collection('users')
      .doc(userId)
      .collection('hikeSchedules')
      .doc(scheduleId)
      .get();

    return nestedDoc.exists ? { id: scheduleId, ...nestedDoc.data() } : null;
  } catch (error) {
    return null;
  }
};

const toJsDate = (value) => {
  if (!value) return null;
  if (typeof value.toDate === 'function') {
    return value.toDate();
  }
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
};

export const getSchedulesByUserId = async (userId) => {
  try {
    if (!userId?.trim()) return [];

    const trimmedId = userId.trim();

    const [rootSnap, nestedSnap] = await Promise.all([
      firestore()
        .collection('hikeSchedules')
        .where('userId', '==', trimmedId)
        .get(),
      firestore()
        .collection('users')
        .doc(trimmedId)
        .collection('hikeSchedules')
        .get(),
    ]);

    const combined = [...rootSnap.docs, ...nestedSnap.docs];

    if (combined.length === 0) {
      return [];
    }

    const deduped = new Map();

    combined.forEach((docSnap) => {
      const data = docSnap.data();
      if (!deduped.has(docSnap.id)) {
        deduped.set(docSnap.id, { id: docSnap.id, ...data });
      }
    });

    const schedules = Array.from(deduped.values());

    schedules.sort((a, b) => {
      const dateA = toJsDate(a.scheduledDate);
      const dateB = toJsDate(b.scheduledDate);
      if (!dateA && !dateB) return 0;
      if (!dateA) return 1;
      if (!dateB) return -1;
      return dateA.getTime() - dateB.getTime();
    });

    return schedules;
  } catch (error) {
    return [];
  }
};

export const getUpcomingSchedules = async (userId) => {
  try {
    const trimmedId = userId?.trim();
    if (!trimmedId) return [];

    const allSchedules = await getSchedulesByUserId(trimmedId);
    const now = new Date();

    return allSchedules
      .filter((schedule) => {
        if (schedule.status !== 'scheduled') return false;
        const scheduledDate = toJsDate(schedule.scheduledDate);
        if (!scheduledDate) return false;
        return scheduledDate.getTime() >= now.getTime();
      })
      .sort((a, b) => {
        const dateA = toJsDate(a.scheduledDate);
        const dateB = toJsDate(b.scheduledDate);
        if (!dateA && !dateB) return 0;
        if (!dateA) return 1;
        if (!dateB) return -1;
        return dateA.getTime() - dateB.getTime();
      });
  } catch (error) {
    return [];
  }
};

export const getUpcomingSchedulesWithReminders = async (userId) => {
  try {
    const trimmedId = userId?.trim();
    if (!trimmedId) return [];

    const allSchedules = await getSchedulesByUserId(trimmedId);
    const now = new Date();

    return allSchedules
      .filter((schedule) => {
        if (!schedule.reminderTime || schedule.reminderTime === 'none') return false;
        if (schedule.status !== 'scheduled') return false;
        const scheduledDate = toJsDate(schedule.scheduledDate);
        if (!scheduledDate) return false;
        return scheduledDate.getTime() >= now.getTime();
      })
      .sort((a, b) => {
        const dateA = toJsDate(a.scheduledDate);
        const dateB = toJsDate(b.scheduledDate);
        if (!dateA && !dateB) return 0;
        if (!dateA) return 1;
        if (!dateB) return -1;
        return dateA.getTime() - dateB.getTime();
      });
  } catch (error) {
    return [];
  }
};

export const checkAndSendHikeReminders = async (userId) => {
  try {
    const trimmedId = userId?.trim();
    if (!trimmedId) return;

    const schedulesWithReminders = await getUpcomingSchedulesWithReminders(trimmedId);
    const now = Date.now();

    for (const schedule of schedulesWithReminders) {
      try {
        const scheduledDate = toJsDate(schedule.scheduledDate);
        if (!scheduledDate) continue;

        const reminderMinutes = parseReminderTime(schedule.reminderTime);
        const reminderTime = new Date(scheduledDate.getTime() - reminderMinutes * 60000);
        const reminderTimeMs = reminderTime.getTime();

        const timeDiff = reminderTimeMs - now;
        if (timeDiff >= 0 && timeDiff <= 120000) {
          const remindersRef = database().ref(`users/${trimmedId}/hikeScheduleReminders`);
          const remindersSnap = await remindersRef
            .orderByChild('scheduleId')
            .equalTo(schedule.id)
            .once('value');

          if (!remindersSnap.exists() || remindersSnap.numChildren() === 0) {
            const reminderRef = database().ref(`users/${trimmedId}/hikeScheduleReminders`).push();
            await reminderRef.set({
              scheduleId: schedule.id,
              scheduledDate: scheduledDate.getTime(),
              reminderTime: reminderTimeMs,
              reminderTimeString: schedule.reminderTime,
              startPoint: schedule.startPoint,
              destinationPoint: schedule.destinationPoint,
              createdAt: database.ServerValue.TIMESTAMP,
            });

            try {
              await sendNotification(trimmedId, {
                title: 'Hike Reminder',
                body: `Your hike is scheduled in ${schedule.reminderTime || 'soon'}`,
                type: 'hike_reminder',
                relatedId: schedule.id,
                actorId: trimmedId,
                isRead: false,
              });
            } catch (notifError) {}
          }
        }
      } catch (scheduleError) {}
    }
  } catch (error) {}
};

export const updateSchedule = async (scheduleId, updates = {}, userIdParam) => {
  if (!scheduleId?.trim()) throw new Error('scheduleId is required');

  const userId = (userIdParam || getCurrentUserId() || '').trim();
  const payload = {
    ...updates,
    updatedAt: firestore.FieldValue.serverTimestamp(),
  };

  let updated = false;
  let lastError = null;

  try {
    await firestore().collection('hikeSchedules').doc(scheduleId).update(payload);
    updated = true;
  } catch (error) {
    lastError = error;
  }

  if (userId) {
    try {
      await firestore()
        .collection('users')
        .doc(userId)
        .collection('hikeSchedules')
        .doc(scheduleId)
        .update(payload);
      updated = true;
    } catch (error) {
      lastError = error;
    }
  }

  if (updates.reminderTime !== undefined || updates.scheduledDate !== undefined) {
    try {
      const schedule = await getScheduleById(scheduleId, userId);
      if (schedule) {
        const reminderTime = updates.reminderTime || schedule.reminderTime;
        const scheduledDate = updates.scheduledDate || schedule.scheduledDate;
        
        const remindersRef = database().ref(`users/${userId}/hikeScheduleReminders`);
        const remindersSnap = await remindersRef.orderByChild('scheduleId').equalTo(scheduleId).once('value');
        if (remindersSnap.exists()) {
          const updates = {};
          remindersSnap.forEach((child) => {
            updates[child.key] = null;
          });
          await remindersRef.update(updates);
        }
        
        if (reminderTime && reminderTime !== 'none' && scheduledDate) {
          const scheduledDateObj = scheduledDate.toDate ? scheduledDate.toDate() : new Date(scheduledDate);
          const reminderMinutes = parseReminderTime(reminderTime);
          const reminderTimeObj = new Date(scheduledDateObj.getTime() - reminderMinutes * 60000);
          
          if (reminderTimeObj.getTime() > Date.now()) {
            const reminderRef = database().ref(`users/${userId}/hikeScheduleReminders`).push();
            await reminderRef.set({
              scheduleId: scheduleId,
              scheduledDate: scheduledDateObj.getTime(),
              reminderTime: reminderTimeObj.getTime(),
              reminderTimeString: reminderTime,
              startPoint: schedule.startPoint,
              destinationPoint: schedule.destinationPoint,
              createdAt: database.ServerValue.TIMESTAMP,
            });
          }
        }
      }
    } catch (reminderError) {}
  }

  if (!updated) {
    throw lastError || new Error('Failed to update schedule');
  }

  return true;
};

export const deleteSchedule = async (scheduleId, userIdParam) => {
  if (!scheduleId?.trim()) throw new Error('scheduleId is required');

  const userId = (userIdParam || getCurrentUserId() || '').trim();

  let deleted = false;
  let lastError = null;

  try {
    await firestore().collection('hikeSchedules').doc(scheduleId).delete();
    deleted = true;
  } catch (error) {
    lastError = error;
  }

  if (userId) {
    try {
      await firestore()
        .collection('users')
        .doc(userId)
        .collection('hikeSchedules')
        .doc(scheduleId)
        .delete();
      deleted = true;
    } catch (error) {
      lastError = error;
    }
  }

  if (!deleted) {
    throw lastError || new Error('Failed to delete schedule');
  }

  return true;
};

export const completeSchedule = async (scheduleId, hikeId, userIdParam) => {
  if (!scheduleId?.trim() || !hikeId?.trim()) {
    throw new Error('scheduleId and hikeId are required');
  }

  const userId = (userIdParam || getCurrentUserId() || '').trim();
  const payload = {
    status: 'completed',
    completedHikeId: hikeId,
    updatedAt: firestore.FieldValue.serverTimestamp(),
  };

  let updated = false;
  let lastError = null;

  try {
    await firestore().collection('hikeSchedules').doc(scheduleId).update(payload);
    updated = true;
  } catch (error) {
    lastError = error;
  }

  if (userId) {
    try {
      await firestore()
        .collection('users')
        .doc(userId)
        .collection('hikeSchedules')
        .doc(scheduleId)
        .update(payload);
      updated = true;
    } catch (error) {
      lastError = error;
    }
  }

  if (!updated) {
    throw lastError || new Error('Failed to mark schedule as completed');
  }

  return true;
};

export const cancelSchedule = async (scheduleId, userIdParam) => {
  if (!scheduleId?.trim()) throw new Error('scheduleId is required');

  const userId = (userIdParam || getCurrentUserId() || '').trim();
  const payload = {
    status: 'cancelled',
    updatedAt: firestore.FieldValue.serverTimestamp(),
  };

  let updated = false;
  let lastError = null;

  try {
    await firestore().collection('hikeSchedules').doc(scheduleId).update(payload);
    updated = true;
  } catch (error) {
    lastError = error;
  }

  if (userId) {
    try {
      await firestore()
        .collection('users')
        .doc(userId)
        .collection('hikeSchedules')
        .doc(scheduleId)
        .update(payload);
      updated = true;
    } catch (error) {
      lastError = error;
    }
  }

  if (!updated) {
    throw lastError || new Error('Failed to cancel schedule');
  }

  return true;
};
