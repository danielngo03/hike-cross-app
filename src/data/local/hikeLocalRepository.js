import { openDatabase, executeQuery } from '../../config/sqliteConfig';
import { schemaReady } from './databaseSchema';

const toISOString = (timestamp) => {
  if (!timestamp) return null;
  if (timestamp.toDate) {
    return timestamp.toDate().toISOString();
  }
  if (timestamp instanceof Date) {
    return timestamp.toISOString();
  }
  if (typeof timestamp === 'string') {
    return timestamp;
  }
  return null;
};

export const saveHike = async (hikeData) => {
  try {
    await schemaReady;
    const db = await openDatabase();
    const now = new Date().toISOString();
    await executeQuery(
      db,
      `INSERT OR REPLACE INTO hikes 
        (id, userId, title, description, coverImage, gallery, trackingSegments,
         distance, duration, difficulty, visibility, tags, scheduleId,
         createdAt, updatedAt, completedAt, syncedAt)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        hikeData.id,
        hikeData.userId,
        hikeData.title || null,
        hikeData.description || null,
        hikeData.coverImage || null,
        JSON.stringify(hikeData.gallery || []),
        JSON.stringify(hikeData.trackingSegments || []),
        hikeData.distance || 0,
        hikeData.duration || null,
        hikeData.difficulty || null,
        hikeData.visibility || 'public',
        JSON.stringify(hikeData.tags || []),
        hikeData.scheduleId || null,
        toISOString(hikeData.createdAt) || now,
        toISOString(hikeData.updatedAt) || now,
        toISOString(hikeData.completedAt),
        null,
      ]
    );

    return true;
  } catch (error) {
    throw error;
  }
};

export const getPendingHikesByUserId = async (userId) => {
  try {
    await schemaReady;
    const db = await openDatabase();
    const results = await executeQuery(
      db,
      `SELECT * FROM hikes WHERE userId = ? AND syncedAt IS NULL ORDER BY createdAt DESC`,
      [userId]
    );
    return results.rows.raw().map(row => ({
      id: row.id,
      userId: row.userId,
      title: row.title,
      description: row.description,
      coverImage: row.coverImage,
      gallery: row.gallery ? JSON.parse(row.gallery) : [],
      trackingSegments: row.trackingSegments ? JSON.parse(row.trackingSegments) : [],
      distance: row.distance || 0,
      duration: row.duration || null,
      difficulty: row.difficulty || null,
      visibility: row.visibility || 'public',
      tags: row.tags ? JSON.parse(row.tags) : [],
      scheduleId: row.scheduleId || null,
      createdAt: row.createdAt ? new Date(row.createdAt) : null,
      updatedAt: row.updatedAt ? new Date(row.updatedAt) : null,
      completedAt: row.completedAt ? new Date(row.completedAt) : null,
      syncedAt: null,
    }));
  } catch (error) {
    return [];
  }
};

export const deleteLocalHike = async (hikeId) => {
  try {
    await schemaReady;
    const db = await openDatabase();
    await executeQuery(
      db,
      `DELETE FROM hikes WHERE id = ?`,
      [hikeId]
    );
    return true;
  } catch (error) {
    throw error;
  }
};

export const saveHikeSchedule = async (scheduleData) => {
  try {
    if (scheduleData.status !== 'scheduled') {
      return true;
    }

    await schemaReady;
    const db = await openDatabase();
    const now = new Date().toISOString();

    await executeQuery(
      db,
      `INSERT OR REPLACE INTO hike_schedules 
        (id, userId, startPoint, destinationPoint, distance, duration,
         scheduledDate, reminderTime, parkingLocation, status,
         completedHikeId, createdAt, updatedAt, syncedAt)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        scheduleData.id,
        scheduleData.userId,
        JSON.stringify(scheduleData.startPoint || {}),
        JSON.stringify(scheduleData.destinationPoint || {}),
        scheduleData.distance || 0,
        scheduleData.duration || 0,
        toISOString(scheduleData.scheduledDate),
        scheduleData.reminderTime || 'none',
        scheduleData.parkingLocation ? JSON.stringify(scheduleData.parkingLocation) : null,
        scheduleData.status || 'scheduled',
        scheduleData.completedHikeId || null,
        toISOString(scheduleData.createdAt) || now,
        toISOString(scheduleData.updatedAt) || now,
        now,
      ]
    );

    return true;
  } catch (error) {
    throw error;
  }
};

export const getHikeSchedulesByUserId = async (userId) => {
  try {
    await schemaReady;
    const db = await openDatabase();
    const results = await executeQuery(
      db,
      `SELECT * FROM hike_schedules WHERE userId = ? AND status = 'scheduled' ORDER BY scheduledDate ASC, createdAt DESC`,
      [userId]
    );

    return results.rows.raw().map(row => ({
      id: row.id,
      userId: row.userId,
      startPoint: row.startPoint ? JSON.parse(row.startPoint) : {},
      destinationPoint: row.destinationPoint ? JSON.parse(row.destinationPoint) : {},
      distance: row.distance || 0,
      duration: row.duration || 0,
      scheduledDate: row.scheduledDate ? new Date(row.scheduledDate) : null,
      reminderTime: row.reminderTime || 'none',
      parkingLocation: row.parkingLocation ? JSON.parse(row.parkingLocation) : null,
      status: row.status || 'scheduled',
      completedHikeId: row.completedHikeId,
      createdAt: row.createdAt ? new Date(row.createdAt) : null,
      updatedAt: row.updatedAt ? new Date(row.updatedAt) : null,
      syncedAt: row.syncedAt ? new Date(row.syncedAt) : null,
    }));
  } catch (error) {
    return [];
  }
};
