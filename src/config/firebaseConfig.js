import auth from '@react-native-firebase/auth';
import firestore from '@react-native-firebase/firestore';
import database from '@react-native-firebase/database';

// Export Firebase services for use throughout the app
export const firebaseAuth = auth();
export const firestoreDB = firestore();
export const realtimeDB = database();
// Enable local persistence (safe to call multiple times)
try {
  firestore().settings({ persistence: true });
} catch (e) {}

export const setFirestoreNetwork = async (online) => {
  try {
    if (online) {
      await firestore().enableNetwork();
    } else {
      await firestore().disableNetwork();
    }
  } catch (e) {}
};
