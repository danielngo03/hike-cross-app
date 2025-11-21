import messaging from '@react-native-firebase/messaging';
import { PermissionsAndroid, Linking } from 'react-native';
import { upsertUserDevice } from '../data/remote/repositories/userRepository';
import { getCurrentUserId } from './authHelper';
import { getDeviceId, getDeviceInfo } from './deviceHelper';

export const requestNotificationPermission = async () => {
  try {
    if (PermissionsAndroid.VERSION >= 33) {
      const granted = await PermissionsAndroid.request(
        PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS
      );
      if (granted !== PermissionsAndroid.RESULTS.GRANTED) {
        return false;
      }
    }

    const authStatus = await messaging().requestPermission();
    const enabled =
      authStatus === messaging.AuthorizationStatus.AUTHORIZED ||
      authStatus === messaging.AuthorizationStatus.PROVISIONAL;

    return enabled;
  } catch (error) {
    return false;
  }
};

export const setupFCMToken = async () => {
  try {
    const hasPermission = await requestNotificationPermission();
    if (!hasPermission) {
      return null;
    }

    let token;
    try {
      token = await messaging().getToken();
    } catch (tokenError) {
      return null;
    }

    if (!token) {
      return null;
    }

    const userId = getCurrentUserId();
    if (!userId) {
      return token;
    }

    const deviceId = await getDeviceId(userId);
    if (!deviceId) {
      return token;
    }

    const deviceInfo = getDeviceInfo();

    try {
      await upsertUserDevice(userId, deviceId, {
        deviceName: deviceInfo.deviceName,
        platform: deviceInfo.platform,
        fcmToken: token,
        lastActive: new Date(),
      });
    } catch (saveError) {}

    return token;
  } catch (error) {
    return null;
  }
};

export const setupNotificationHandlers = () => {
  messaging().onMessage(async remoteMessage => {
    if (remoteMessage.notification) {
      showLocalNotification(
        remoteMessage.notification.title || 'New notification',
        remoteMessage.notification.body || '',
        remoteMessage.data
      );
    }
  });

  messaging().setBackgroundMessageHandler(async remoteMessage => {});

  messaging()
    .getInitialNotification()
    .then(remoteMessage => {});

  messaging().onNotificationOpenedApp(remoteMessage => {});
};

const showLocalNotification = (title, body, data = {}) => {};

export const deleteFCMToken = async () => {
  try {
    await messaging().deleteToken();
  } catch (error) {}
};

export const checkNotificationPermission = async () => {
  try {
    if (PermissionsAndroid.VERSION >= 33) {
      const granted = await PermissionsAndroid.check(
        PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS
      );
      if (!granted) {
        return false;
      }
    }

    const authStatus = await messaging().hasPermission();
    return (
      authStatus === messaging.AuthorizationStatus.AUTHORIZED ||
      authStatus === messaging.AuthorizationStatus.PROVISIONAL
    );
  } catch (error) {
    return false;
  }
};

export const openNotificationSettings = async () => {
  try {
    await Linking.openSettings();
  } catch (error) {}
};

export const initializeNotifications = async () => {
  try {
    setupNotificationHandlers();
    const token = await setupFCMToken();
    
    const userId = getCurrentUserId();
    if (userId) {
      import('../data/remote/repositories/hikeRepository')
        .then(({ checkAndSendHikeReminders }) => {
          checkAndSendHikeReminders(userId).catch(() => {});
        })
        .catch(() => {});
    }
    
    return token;
  } catch (error) {
    return null;
  }
};
