import { openDatabase, executeQuery } from '../../config/sqliteConfig';

export const initializeDatabase = async () => {
  try {
    const db = await openDatabase();

    await executeQuery(
      db,
      `DROP TABLE IF EXISTS current_user`
    );
    await executeQuery(
      db,
      `CREATE TABLE IF NOT EXISTS current_user (
        id TEXT PRIMARY KEY,
        email TEXT,
        displayName TEXT,
        username TEXT,
        photoUrl TEXT,
        bio TEXT,
        emailVerified INTEGER DEFAULT 0,
        syncedAt TEXT
      )`
    );

    await executeQuery(
      db,
      `CREATE TABLE IF NOT EXISTS hikes (
        id TEXT PRIMARY KEY,
        userId TEXT NOT NULL,
        title TEXT,
        description TEXT,
        coverImage TEXT,
        gallery TEXT,
        trackingSegments TEXT,
        distance REAL DEFAULT 0,
        duration TEXT,
        difficulty TEXT,
        visibility TEXT,
        tags TEXT,
        scheduleId TEXT,
        createdAt TEXT,
        updatedAt TEXT,
        completedAt TEXT,
        syncedAt TEXT
      )`
    );

    await executeQuery(
      db,
      `CREATE TABLE IF NOT EXISTS hike_schedules (
        id TEXT PRIMARY KEY,
        userId TEXT NOT NULL,
        startPoint TEXT,
        destinationPoint TEXT,
        distance REAL DEFAULT 0,
        duration INTEGER DEFAULT 0,
        scheduledDate TEXT,
        reminderTime TEXT,
        parkingLocation TEXT,
        status TEXT,
        completedHikeId TEXT,
        createdAt TEXT,
        updatedAt TEXT,
        syncedAt TEXT
      )`
    );

    await executeQuery(
      db,
      `CREATE TABLE IF NOT EXISTS sync_metadata (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        entityType TEXT NOT NULL,
        entityId TEXT NOT NULL,
        lastSyncAt TEXT,
        UNIQUE(entityType, entityId)
      )`
    );

    await executeQuery(
      db,
      `CREATE INDEX IF NOT EXISTS idx_hikes_userId ON hikes(userId)`
    );
    await executeQuery(
      db,
      `CREATE INDEX IF NOT EXISTS idx_hikes_syncedAt ON hikes(syncedAt)`
    );
    await executeQuery(
      db,
      `CREATE INDEX IF NOT EXISTS idx_schedules_userId ON hike_schedules(userId)`
    );
    await executeQuery(
      db,
      `CREATE INDEX IF NOT EXISTS idx_schedules_status ON hike_schedules(status)`
    );
    await executeQuery(
      db,
      `CREATE INDEX IF NOT EXISTS idx_current_user_syncedAt ON current_user(syncedAt)`
    );
  } catch (error) {
    throw error;
  }
};

export const schemaReady = initializeDatabase();
