import { serverTimestamp } from '@react-native-firebase/firestore';

export const UserSchema = {
  id: '',
  email: '',
  displayName: '',
  username: '',
  photoUrl: '',
  bio: '',
  emailVerified: false,
  lastActive: serverTimestamp(),
  deletedAt: null,
  createdAt: serverTimestamp(),
  updatedAt: serverTimestamp(),
};

export const UserFollowerSchema = {
  userId: '',
  createdAt: serverTimestamp(),
};

export const UserFollowingSchema = {
  userId: '',
  createdAt: serverTimestamp(),
};

export const UserDeviceSchema = {
  id: '',
  deviceName: '',
  platform: '',
  fcmToken: '',
  ipAddress: '',
  location: '',
  lastActive: serverTimestamp(),
  createdAt: serverTimestamp(),
};

export const UserNotificationSchema = {
  id: '',
  title: '',
  body: '',
  type: '',
  relatedId: '',
  isRead: false,
  createdAt: serverTimestamp(),
};
