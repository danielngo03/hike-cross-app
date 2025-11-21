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

export const saveCurrentUser = async (userData) => {
  try {
    await schemaReady;
    const db = await openDatabase();
    const now = new Date().toISOString();

    await executeQuery(
      db,
      `INSERT OR REPLACE INTO current_user 
        (id, email, displayName, username, photoUrl, bio, emailVerified, syncedAt)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        userData.id,
        userData.email || null,
        userData.displayName || null,
        userData.username || null,
        userData.photoUrl || null,
        userData.bio || null,
        userData.emailVerified ? 1 : 0,
        now,
      ]
    );

    return true;
  } catch (error) {
    throw error;
  }
};

export const getCurrentUser = async () => {
  try {
    await schemaReady;
    const db = await openDatabase();
    const results = await executeQuery(
      db,
      `SELECT * FROM current_user LIMIT 1`
    );

    if (results.rows.length > 0) {
      const row = results.rows.item(0);
      return {
        id: row.id,
        email: row.email,
        displayName: row.displayName,
        username: row.username,
        photoUrl: row.photoUrl,
        bio: row.bio,
        emailVerified: row.emailVerified === 1,
        syncedAt: row.syncedAt ? new Date(row.syncedAt) : null,
      };
    }
    return null;
  } catch (error) {
    return null;
  }
};

export const clearCurrentUser = async () => {
  try {
    await schemaReady;
    const db = await openDatabase();
    await executeQuery(
      db,
      `DELETE FROM current_user`
    );
    return true;
  } catch (error) {
    throw error;
  }
};
