import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { upsertUserDevice, getUserDevices } from '../data/remote/repositories/userRepository';
import { getCurrentUserId } from './authHelper';

const DEVICE_UNIQUE_ID_KEY = '@device_unique_id';

const generateUniqueId = () => {
  return `${Date.now()}_${Math.random().toString(36).substring(2, 15)}_${Math.random().toString(36).substring(2, 15)}`;
};

export const getOrCreateDeviceUniqueId = async () => {
  try {
    let uniqueId = await AsyncStorage.getItem(DEVICE_UNIQUE_ID_KEY);
    if (!uniqueId) {
      uniqueId = generateUniqueId();
      await AsyncStorage.setItem(DEVICE_UNIQUE_ID_KEY, uniqueId);
    }
    return uniqueId;
  } catch (error) {
    const fallbackId = generateUniqueId();
    try {
      await AsyncStorage.setItem(DEVICE_UNIQUE_ID_KEY, fallbackId);
    } catch (e) {}
    return fallbackId;
  }
};

export const getDeviceInfo = () => {
  const osVersion = Platform.Version.toString();
  const platform = Platform.OS === 'ios' ? `iOS ${osVersion}` : `Android ${osVersion}`;
  
  let deviceName = '';
  if (Platform.OS === 'ios') {
    deviceName = `iPhone (${osVersion})`;
  } else {
    deviceName = `Android Device (${osVersion})`;
  }

  return {
    platform,
    deviceName,
  };
};

export const getDeviceId = async (userId = null) => {
  const resolvedUserId = userId || getCurrentUserId();
  if (!resolvedUserId) return null;
  
  const deviceInfo = getDeviceInfo();
  const uniqueId = await getOrCreateDeviceUniqueId();
  return `${resolvedUserId}_${deviceInfo.platform}_${uniqueId}`;
};

export const getIPAddress = async () => {
  try {
    const response = await fetch('https://api.ipify.org?format=json');
    const data = await response.json();
    return data.ip || '';
  } catch (error) {
    return '';
  }
};

export const getLocationString = async (latitude, longitude) => {
  try {
    if (!latitude || !longitude) return '';
    
    const reverseGeocodeUrl =
      `https://nominatim.openstreetmap.org/reverse?` +
      `lat=${latitude}&lon=${longitude}&` +
      `format=json&` +
      `addressdetails=1`;

    const response = await fetch(reverseGeocodeUrl, {
      headers: {
        'User-Agent': 'CrossApp/1.0',
      },
    });
    
    if (!response.ok) return '';
    
    const data = await response.json();

    if (data.address) {
      const address = data.address;
      const parts = [];
      
      if (address.city || address.town || address.village) {
        parts.push(address.city || address.town || address.village);
      }
      if (address.state || address.region) {
        parts.push(address.state || address.region);
      }
      if (address.country) {
        parts.push(address.country);
      }
      
      return parts.join(', ') || data.display_name || '';
    }
    return data.display_name || '';
  } catch (error) {
    return '';
  }
};

export const saveDeviceInfo = async (userId, additionalInfo = {}) => {
  try {
    if (!userId) return false;

    const deviceInfo = getDeviceInfo();
    const deviceId = await getDeviceId(userId);
    if (!deviceId) return false;

    let ipAddress = additionalInfo.ipAddress || '';
    if (!ipAddress) {
      ipAddress = await getIPAddress();
    }

    let location = additionalInfo.location || '';
    if (!location && additionalInfo.latitude && additionalInfo.longitude) {
      location = await getLocationString(additionalInfo.latitude, additionalInfo.longitude);
    }

    const deviceData = {
      deviceName: additionalInfo.deviceName || deviceInfo.deviceName,
      platform: deviceInfo.platform,
      fcmToken: additionalInfo.fcmToken || '',
      ipAddress: ipAddress,
      location: location,
      lastActive: new Date(),
    };

    await upsertUserDevice(userId, deviceId, deviceData);
    return true;
  } catch (error) {
    return false;
  }
};

export const updateDeviceLocation = async (userId, location) => {
  try {
    if (!userId) return false;

    if (location && location !== cachedDeviceInfo.location) {
      cachedDeviceInfo.location = location;
      const deviceId = await getDeviceId(userId);
      if (!deviceId) return false;

      await upsertUserDevice(userId, deviceId, {
        location: location || '',
        lastActive: new Date(),
      });

      return true;
    }
    return false;
  } catch (error) {
    return false;
  }
};

export const updateDeviceIP = async (userId, ipAddress) => {
  try {
    if (!userId) return false;

    if (ipAddress && ipAddress !== cachedDeviceInfo.ipAddress) {
      cachedDeviceInfo.ipAddress = ipAddress;
      const deviceId = await getDeviceId(userId);
      if (!deviceId) return false;

      await upsertUserDevice(userId, deviceId, {
        ipAddress: ipAddress || '',
        lastActive: new Date(),
      });

      return true;
    }
    return false;
  } catch (error) {
    return false;
  }
};

let lastActiveUpdateTime = 0;
const LAST_ACTIVE_UPDATE_INTERVAL = 60 * 1000;

export const checkDeviceExists = async (userId) => {
  try {
    if (!userId) return false;
    
    const deviceId = await getDeviceId(userId);
    if (!deviceId) return false;
    
    const existingDevice = await getUserDeviceById(userId, deviceId);
    return !!existingDevice;
  } catch (error) {
    return false;
  }
};

export const updateDeviceLastActive = async (userId) => {
  try {
    if (!userId) return false;

    const now = Date.now();
    if (now - lastActiveUpdateTime < LAST_ACTIVE_UPDATE_INTERVAL) {
      return false;
    }

    const deviceId = await getDeviceId(userId);
    if (!deviceId) return false;

    const deviceExists = await checkDeviceExists(userId);
    if (!deviceExists) {
      return false;
    }

    await upsertUserDevice(userId, deviceId, {
      lastActive: new Date(),
    });

    lastActiveUpdateTime = now;
    return true;
  } catch (error) {
    return false;
  }
};

let cachedDeviceInfo = {
  ipAddress: null,
  location: null,
  deviceName: null,
  platform: null,
  lastCheckTime: null,
};

const CACHE_DURATION = 5 * 60 * 1000;

const getUserDeviceById = async (userId, deviceId) => {
  try {
    const devices = await getUserDevices(userId);
    return devices.find(d => d.id === deviceId) || null;
  } catch (error) {
    return null;
  }
};

export const saveDeviceInfoIfChanged = async (userId, additionalInfo = {}) => {
  try {
    if (!userId) return false;

    const deviceInfo = getDeviceInfo();
    const deviceId = await getDeviceId(userId);
    if (!deviceId) return false;

    const existingDevice = await getUserDeviceById(userId, deviceId);
    
    const now = Date.now();
    const shouldCheckIP = !existingDevice || 
                         !existingDevice.ipAddress || 
                         !cachedDeviceInfo.ipAddress || 
                         (now - (cachedDeviceInfo.lastCheckTime || 0)) > CACHE_DURATION;
    
    let ipAddress = '';
    let location = '';
    let deviceName = additionalInfo.deviceName || deviceInfo.deviceName;
    let hasChanges = false;
    const updateData = {};

    if (shouldCheckIP) {
      const newIP = await getIPAddress();
      if (newIP) {
        ipAddress = newIP;
        if (newIP !== (existingDevice?.ipAddress || cachedDeviceInfo.ipAddress || '')) {
          updateData.ipAddress = newIP;
          hasChanges = true;
        }
        cachedDeviceInfo.ipAddress = newIP;
      } else {
        ipAddress = existingDevice?.ipAddress || cachedDeviceInfo.ipAddress || '';
      }
    } else {
      ipAddress = existingDevice?.ipAddress || cachedDeviceInfo.ipAddress || '';
    }

    if (additionalInfo.latitude && additionalInfo.longitude) {
      const newLocation = await getLocationString(additionalInfo.latitude, additionalInfo.longitude);
      if (newLocation) {
        location = newLocation;
        if (newLocation !== (existingDevice?.location || cachedDeviceInfo.location || '')) {
          updateData.location = newLocation;
          hasChanges = true;
        }
        cachedDeviceInfo.location = newLocation;
      } else {
        location = existingDevice?.location || cachedDeviceInfo.location || '';
      }
    } else {
      location = existingDevice?.location || cachedDeviceInfo.location || '';
    }

    if (!existingDevice || !existingDevice.deviceName || deviceName !== (existingDevice.deviceName || cachedDeviceInfo.deviceName || '')) {
      updateData.deviceName = deviceName;
      cachedDeviceInfo.deviceName = deviceName;
      hasChanges = true;
    } else {
      cachedDeviceInfo.deviceName = deviceName;
    }

    if (!existingDevice || !existingDevice.platform || deviceInfo.platform !== (existingDevice.platform || cachedDeviceInfo.platform || '')) {
      updateData.platform = deviceInfo.platform;
      cachedDeviceInfo.platform = deviceInfo.platform;
      hasChanges = true;
    } else {
      cachedDeviceInfo.platform = deviceInfo.platform;
    }

    if (additionalInfo.fcmToken && additionalInfo.fcmToken !== (existingDevice?.fcmToken || '')) {
      updateData.fcmToken = additionalInfo.fcmToken;
      hasChanges = true;
    }

    if (!existingDevice) {
      hasChanges = true;
      updateData.deviceName = deviceName;
      updateData.platform = deviceInfo.platform;
      updateData.fcmToken = additionalInfo.fcmToken || '';
      updateData.ipAddress = ipAddress;
      updateData.location = location;
    }
    
    if (!hasChanges) {
      cachedDeviceInfo.lastCheckTime = now;
      return false;
    }

    updateData.lastActive = new Date();

    await upsertUserDevice(userId, deviceId, updateData);
    cachedDeviceInfo.lastCheckTime = now;
    return true;
  } catch (error) {
    return false;
  }
};
