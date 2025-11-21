import SQLite from 'react-native-sqlite-storage';

// Enable Promise for SQLite to use async, await
SQLite.enablePromise(true);

SQLite.DEBUG(true); 

// Open database
const openDatabase = async () => {
  try {
    const db = await SQLite.openDatabase({
      name: 'hikeapp.db',
      location: 'default'
    });
    console.log('Database opened successfully');
    return db;
  } catch (error) {
    console.error('Error opening database:', error);
    throw error;
  }
};

// Execute query
const executeQuery = async (db, query, params = []) => {
  try {
    const [results] = await db.executeSql(query, params);
    return results;
  } catch (error) {
    console.error('SQL Error:', error);
    throw error;
  }
};

export {
  openDatabase,
  executeQuery
};