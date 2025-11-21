import {
  getAuth,
  signInWithEmailAndPassword as firebaseSignIn,
  createUserWithEmailAndPassword as firebaseCreateUser,
  sendPasswordResetEmail as firebaseSendPasswordReset,
  sendEmailVerification as firebaseSendEmailVerification,
  signOut as firebaseSignOut,
  onAuthStateChanged as firebaseOnAuthStateChanged,
  reload as firebaseReload,
  updatePassword as firebaseUpdatePassword,
  reauthenticateWithCredential,
  EmailAuthProvider,
} from '@react-native-firebase/auth';

import { getUserById, updateUser } from '../data/remote/repositories/userRepository';

export const getCurrentUser = () => {
  try {
    return getAuth().currentUser;
  } catch (error) {
    return null;
  }
};

export const signInWithEmailAndPassword = async (email, password) => {
  try {
    const userCredential = await firebaseSignIn(getAuth(), email, password);
    return userCredential;
  } catch (error) {
    throw error;
  }
};

export const createUserWithEmailAndPassword = async (email, password) => {
  try {
    const userCredential = await firebaseCreateUser(getAuth(), email, password);
    return userCredential;
  } catch (error) {
    throw error;
  }
};

export const sendEmailVerification = async () => {
  try {
    await firebaseSendEmailVerification(getAuth().currentUser);
    return true;
  } catch (error) {
    throw error;
  }
};

export const sendEmailForPasswordReset = async email => {
  try {
    await firebaseSendPasswordReset(getAuth(), email);
    return true;
  } catch (error) {
    throw error;
  }
};

export const reloadCurrentUser = async () => {
  try {
    const user = getAuth().currentUser;
    if (user) {
      await firebaseReload(user);
    }
    return true;
  } catch (error) {
    return false;
  }
};

export const reauthenticateUser = async (currentPassword) => {
  try {
    const user = getAuth().currentUser;
    if (!user || !user.email) {
      throw new Error('No user is currently signed in');
    }
    const credential = EmailAuthProvider.credential(user.email, currentPassword);
    await reauthenticateWithCredential(user, credential);
    return true;
  } catch (error) {
    throw error;
  }
};

export const updatePassword = async (newPassword) => {
  try {
    await firebaseUpdatePassword(getAuth().currentUser, newPassword);
    return true;
  } catch (error) {
    throw error;
  }
};

export const checkEmailVerificationStatus = async () => {
  try {
    const currentUser = getAuth().currentUser;
    if (!currentUser) {
      return false;
    }
    await firebaseReload(currentUser);
    return getAuth().currentUser?.emailVerified || false;
  } catch (error) {
    return false;
  }
};

export const getCurrentUserEmail = () => {
  try {
    return getCurrentUser()?.email;
  } catch (error) {
    return null;
  }
};

export const getCurrentUserId = () => {
  try {
    return getCurrentUser()?.uid;
  } catch (error) {
    return null;
  }
};

export const isLoggedIn = () => {
  try {
    return !!getAuth().currentUser;
  } catch (error) {
    return false;
  }
};

export const isLoggedOut = () => {
  try {
    return !getAuth().currentUser;
  } catch (error) {
    return false;
  }
};

export const watchAuthState = callback => {
  try {
    return firebaseOnAuthStateChanged(getAuth(), callback);
  } catch (error) {
    return null;
  }
};

export const signOut = async () => {
  try {
    const currentUser = getAuth().currentUser;
    if (!currentUser) {
      return true;
    }
    await firebaseSignOut(getAuth());
    return true;
  } catch (error) {
    if (error.code === 'auth/no-current-user') {
      return true;
    }
    return false;
  }
};

export const getCompleteAuthState = async () => {
  try {
    const currentUser = getCurrentUser();
    if (!currentUser?.uid) {
      return {
        isLoggedIn: false,
        isEmailVerified: false,
        profileComplete: false,
      };
    }

    await reloadCurrentUser();
    const freshUser = getCurrentUser();

    const userDoc = await getUserById(currentUser.uid);
    if (!userDoc) {
      return {
        isLoggedIn: true,
        isEmailVerified: false,
        profileComplete: false,
      };
    }

    if (freshUser?.emailVerified && !userDoc.emailVerified) {
      await updateUser(freshUser.uid, { emailVerified: true });
      userDoc.emailVerified = true;
    }

    return {
      isLoggedIn: true,
      isEmailVerified: userDoc.emailVerified || false,
      profileComplete: !!(userDoc.displayName?.trim() && userDoc.username?.trim()),
    };
  } catch (error) {
    return {
      isLoggedIn: false,
      isEmailVerified: false,
      profileComplete: false,
    };
  }
};
