import { useState } from 'react';
import { createUser, getUserById, getUserByEmail, updateUser } from '../../data/remote/repositories/userRepository';
import { generateDefaultAvatarUrl } from '../../utils/avatarGenerator';
import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendEmailForPasswordReset,
  sendEmailVerification,
  getCurrentUser,
  reloadCurrentUser
} from '../../utils/authHelper';
import { saveDeviceInfoIfChanged } from '../../utils/deviceHelper';
import { syncCurrentUserFromRemote } from '../../data/async/userAsyncRepository';

export const useAuthViewModel = () => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const checkEmailExists = async (email) => {
    const user = await getUserByEmail(email);
    return { exists: !!user };
  };

  const login = async (email, password) => {
    setLoading(true);
    setError(null);
    try {
      const userCredential = await signInWithEmailAndPassword(email, password);
      if (!userCredential.user) throw new Error('Login failed');

      const userDoc = await getUserById(userCredential.user.uid);
      if (!userDoc) throw new Error('User not found');

      await saveDeviceInfoIfChanged(userCredential.user.uid).catch(() => {});

      await syncCurrentUserFromRemote(userCredential.user.uid).catch(() => {});

      setLoading(false);
      return { user: userCredential.user, userDoc };
    } catch (error) {
      setError(error.message);
      setLoading(false);
      throw error;
    }
  };

  const register = async (email, password, displayName) => {
    setLoading(true);
    setError(null);
    try {
      const userCredential = await createUserWithEmailAndPassword(email, password);
      if (!userCredential.user) throw new Error('Registration failed');

      await createUser(userCredential.user.uid, {
        email,
        displayName: displayName || '',
        emailVerified: false,
        photoUrl: generateDefaultAvatarUrl(email),
      });

      await saveDeviceInfoIfChanged(userCredential.user.uid).catch(() => {});

      await syncCurrentUserFromRemote(userCredential.user.uid).catch(() => {});

      setLoading(false);
      return userCredential.user;
    } catch (error) {
      setError(error.message);
      setLoading(false);
      throw error;
    }
  };

  const forgotPassword = async (email) => {
    setLoading(true);
    setError(null);
    try {
      await sendEmailForPasswordReset(email);
      setLoading(false);
    } catch (error) {
      setError(error.message);
      setLoading(false);
      throw error;
    }
  };

  const verifyEmail = async () => {
    setLoading(true);
    setError(null);
    try {
      if (!getCurrentUser()) throw new Error('No user signed in');
      await sendEmailVerification();
      setLoading(false);
    } catch (error) {
      setError(error.message);
      setLoading(false);
      throw error;
    }
  };

  const updateEmailVerificationStatus = async () => {
    try {
      const currentUser = getCurrentUser();
      if (!currentUser) return { verified: false, alreadyVerified: false };

      await reloadCurrentUser();
      const freshUser = getCurrentUser();

      if (!freshUser?.emailVerified) return { verified: false, alreadyVerified: false };

      const userDoc = await getUserById(freshUser.uid);
      if (!userDoc) return { verified: false, alreadyVerified: false };

      if (userDoc.emailVerified) return { verified: true, alreadyVerified: true };

      await updateUser(freshUser.uid, { emailVerified: true });
      return { verified: true, alreadyVerified: false };
    } catch (error) {
      setError(error.message);
      return { verified: false, alreadyVerified: false };
    }
  };

  return {
    loading,
    error,
    checkEmailExists,
    login,
    register,
    forgotPassword,
    verifyEmail,
    updateEmailVerificationStatus
  };
};
