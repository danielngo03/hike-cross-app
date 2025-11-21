import RNFS from 'react-native-fs';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { isOnline } from '../utils/networkHelper';

const AVATAR_KEY_PREFIX = 'avatar:';
const MEDIA_DIR = `${RNFS.CachesDirectoryPath}/media`;
const AVATAR_DIR = `${MEDIA_DIR}/avatars`;
const GALLERY_IMG_DIR = `${MEDIA_DIR}/gallery/images`;
const GALLERY_VID_DIR = `${MEDIA_DIR}/gallery/videos`;

const IMAGE_EXTS = new Set(['jpg', 'jpeg', 'png', 'webp', 'heic', 'heif', 'gif']);
const VIDEO_EXTS = new Set(['mp4', 'mov', 'm4v']);

const storageKeyForAvatar = (userId) => `${AVATAR_KEY_PREFIX}${userId}`;

async function ensureDir(path) {
  try {
    const exists = await RNFS.exists(path);
    if (!exists) {
      await RNFS.mkdir(path);
    }
  } catch {}
}

function extFromString(name) {
  if (!name) return '';
  const base = name.split('?')[0] || name;
  if (!base.includes('.')) return '';
  const raw = base.substring(base.lastIndexOf('.') + 1).toLowerCase();
  if (raw.length > 5) return '';
  return raw;
}

function getExtensionFromUrlOrPath(urlOrPath, fallback = '') {
  try {
    const extFromUrl = extFromString(new URL(urlOrPath).pathname || '');
    if (extFromUrl) return extFromUrl;
  } catch {}
  const extLocal = extFromString(urlOrPath || '');
  return extLocal || fallback;
}

function toFileUri(p) {
  if (!p) return null;
  return p.startsWith('file://') ? p : `file://${p}`;
}

function isImageExt(ext) {
  return IMAGE_EXTS.has((ext || '').toLowerCase());
}

function isVideoExt(ext) {
  return VIDEO_EXTS.has((ext || '').toLowerCase());
}

export async function cacheAvatarToFile(userId, remoteUrl) {
  if (!userId || !remoteUrl) return null;
  try {
    const online = await isOnline().catch(() => false);
    if (!online) {
      return null;
    }
    await ensureDir(AVATAR_DIR);
    const detected = getExtensionFromUrlOrPath(remoteUrl);
    const ext = isImageExt(detected) ? detected : 'jpg';
    const targetPath = `${AVATAR_DIR}/${userId}.${ext}`;
    await RNFS.downloadFile({ fromUrl: remoteUrl, toFile: targetPath }).promise;
    const localUri = toFileUri(targetPath);
    await AsyncStorage.setItem(storageKeyForAvatar(userId), localUri);
    return localUri;
  } catch {
    return null;
  }
}

export async function getAvatarUri(userId, remoteUrl) {
  try {
    const localUri = await AsyncStorage.getItem(storageKeyForAvatar(userId));
    if (localUri) {
      const exists = await RNFS.exists(localUri.replace('file://', ''));
      if (exists) return localUri;
    }
  } catch {}
  return remoteUrl || null;
}

export async function clearAvatarCache(userId) {
  try {
    const key = storageKeyForAvatar(userId);
    const localUri = await AsyncStorage.getItem(key);
    if (localUri) {
      const path = localUri.replace('file://', '');
      const exists = await RNFS.exists(path);
      if (exists) {
        await RNFS.unlink(path).catch(() => {});
      }
      await AsyncStorage.removeItem(key);
    }
    return true;
  } catch {
    return false;
  }
}

export async function saveLocalImage(tempUri) {
  if (!tempUri) return null;
  try {
    await ensureDir(GALLERY_IMG_DIR);
    const detected = getExtensionFromUrlOrPath(tempUri);
    const ext = isImageExt(detected) ? detected : 'jpg';
    const fileName = `${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
    const targetPath = `${GALLERY_IMG_DIR}/${fileName}`;
    try {
      await RNFS.copyFile(tempUri.replace('file://', ''), targetPath);
    } catch {
      const online = await isOnline().catch(() => false);
      if (!online) return null;
      await RNFS.downloadFile({ fromUrl: tempUri, toFile: targetPath }).promise;
    }
    return toFileUri(targetPath);
  } catch {
    return null;
  }
}

export async function saveLocalVideo(tempUri) {
  if (!tempUri) return null;
  try {
    await ensureDir(GALLERY_VID_DIR);
    const detected = getExtensionFromUrlOrPath(tempUri);
    const ext = isVideoExt(detected) ? detected : 'mp4';
    const fileName = `${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
    const targetPath = `${GALLERY_VID_DIR}/${fileName}`;
    try {
      await RNFS.copyFile(tempUri.replace('file://', ''), targetPath);
    } catch {
      const online = await isOnline().catch(() => false);
      if (!online) return null;
      await RNFS.downloadFile({ fromUrl: tempUri, toFile: targetPath }).promise;
    }
    return toFileUri(targetPath);
  } catch {
    return null;
  }
}

export async function saveLocalMedia(type, tempUri) {
  const kind = (type || '').toLowerCase();
  if (kind === 'video') return saveLocalVideo(tempUri);
  return saveLocalImage(tempUri);
}

export async function resolveImageUri(item) {
  try {
    if (item?.localUri) {
      const path = item.localUri.replace('file://', '');
      if (await RNFS.exists(path)) {
        return item.localUri;
      }
    }
  } catch {}
  return item?.remoteUrl || null;
}

export async function resolveMediaUri(item) {
  return resolveImageUri(item);
}

export async function fileExists(uriOrPath) {
  try {
    const path = (uriOrPath || '').replace('file://', '');
    return await RNFS.exists(path);
  } catch {
    return false;
  }
}

export async function removeLocalFile(uriOrPath) {
  try {
    const path = (uriOrPath || '').replace('file://', '');
    const exists = await RNFS.exists(path);
    if (exists) {
      await RNFS.unlink(path);
    }
    return true;
  } catch {
    return false;
  }
}
