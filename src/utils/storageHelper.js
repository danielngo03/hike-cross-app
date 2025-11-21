import { supabase } from '../config/supabaseConfig';
import RNFS from 'react-native-fs';
import { decode } from 'base-64';

const BUCKET_NAME = 'm-hike';

export const uploadAvatar = async (userId, fileUri, fileType = 'image/jpeg') => {
  try {
    if (fileType !== 'image/png' && fileType !== 'image/jpeg') {
      throw new Error('Only PNG and JPEG formats are supported');
    }
    const fileExtension = fileType === 'image/png' ? 'png' : 'jpg';
    const timestamp = Date.now();
    const fileName = `${userId}_${timestamp}.${fileExtension}`;
    const filePath = `avatars/${fileName}`;

    const base64Data = await RNFS.readFile(fileUri, 'base64');

    const binaryString = decode(base64Data);
    const bytes = new Uint8Array(binaryString.length);
    for (let i = 0; i < binaryString.length; i++) {
      bytes[i] = binaryString.charCodeAt(i);
    }
    const { error } = await supabase.storage
      .from(BUCKET_NAME)
      .upload(filePath, bytes.buffer, {
        contentType: fileType,
        upsert: false,
        cacheControl: '3600',
      });
    if (error) {
      throw new Error(`Upload failed: ${error.message}`);
    }
    const { data: { publicUrl } } = supabase.storage
      .from(BUCKET_NAME)
      .getPublicUrl(filePath);
    return publicUrl;
  } catch (error) {
    throw error;
  }
};

export const uploadHikeCover = async (userId, hikeId, fileUri, fileType = 'image/jpeg') => {
  try {
    if (fileType !== 'image/png' && fileType !== 'image/jpeg') {
      throw new Error('Only PNG and JPEG formats are supported');
    }
    const fileExtension = fileType === 'image/png' ? 'png' : 'jpg';
    const timestamp = Date.now();
    const fileName = `cover_${timestamp}.${fileExtension}`;
    const filePath = `hikes/${userId}/${hikeId}/${fileName}`;

    const base64Data = await RNFS.readFile(fileUri, 'base64');

    const binaryString = decode(base64Data);
    const bytes = new Uint8Array(binaryString.length);
    for (let i = 0; i < binaryString.length; i++) {
      bytes[i] = binaryString.charCodeAt(i);
    }

    const { error } = await supabase.storage
      .from(BUCKET_NAME)
      .upload(filePath, bytes.buffer, {
        contentType: fileType,
        upsert: false,
        cacheControl: '3600',
      });

    if (error) {
      throw new Error(`Upload failed: ${error.message}`);
    }

    const { data: { publicUrl } } = supabase.storage
      .from(BUCKET_NAME)
      .getPublicUrl(filePath);

    return publicUrl;
  } catch (error) {
    throw error;
  }
};

export const uploadHikeMedia = async (userId, hikeId, fileUri, fileType) => {
  try {
    const isVideo = fileType?.startsWith('video/');
    const isImage = fileType?.startsWith('image/');

    if (!isVideo && !isImage) {
      throw new Error('Only images and videos are supported');
    }

    let fileExtension = 'jpg';
    if (isVideo) {
      fileExtension = fileType.includes('mp4') ? 'mp4' : 'mov';
    } else if (fileType === 'image/png') {
      fileExtension = 'png';
    }

    const timestamp = Date.now();
    const random = Math.random().toString(36).substring(7);
    const fileName = `${isVideo ? 'video' : 'image'}_${timestamp}_${random}.${fileExtension}`;
    const filePath = `hikes/${userId}/${hikeId}/gallery/${fileName}`;

    const base64Data = await RNFS.readFile(fileUri, 'base64');

    const binaryString = decode(base64Data);
    const bytes = new Uint8Array(binaryString.length);
    for (let i = 0; i < binaryString.length; i++) {
      bytes[i] = binaryString.charCodeAt(i);
    }

    const { error } = await supabase.storage
      .from(BUCKET_NAME)
      .upload(filePath, bytes.buffer, {
        contentType: fileType,
        upsert: false,
        cacheControl: '3600',
      });

    if (error) {
      throw new Error(`Upload failed: ${error.message}`);
    }

    const { data: { publicUrl } } = supabase.storage
      .from(BUCKET_NAME)
      .getPublicUrl(filePath);

    return publicUrl;
  } catch (error) {
    throw error;
  }
};
