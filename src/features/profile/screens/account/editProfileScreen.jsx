import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/Ionicons';
import { useNavigation } from '@react-navigation/native';
import ImagePicker from 'react-native-image-crop-picker';
import { getCurrentUser } from '../../../../utils/authHelper';
import { useProfileViewModel } from '../../profileViewModel';
import { validateDisplayName, validateUsername } from '../../profileValidator';

const EditProfileScreen = () => {
  const navigation = useNavigation();
  const { completeProfile, updateAvatar, getUserData, checkUsernameAvailability } = useProfileViewModel();

  const [user, setUser] = useState(null);
  const [formData, setFormData] = useState({
    displayName: '',
    username: '',
    bio: '',
  });
  const [saving, setSaving] = useState(false);
  const [usernameAvailable, setUsernameAvailable] = useState(null);
  const [checkingUsername, setCheckingUsername] = useState(false);
  const [errors, setErrors] = useState({
    displayName: '',
    username: '',
  });
  const [localPhotoUri, setLocalPhotoUri] = useState(null);

  useEffect(() => {
    loadUserData();
  }, []);

  useEffect(() => {
    const checkUsername = async () => {
      if (!formData.username || formData.username.length < 3) {
        setUsernameAvailable(null);
        return;
      }

      if (user && formData.username === user.username) {
        setUsernameAvailable(true);
        return;
      }

      setCheckingUsername(true);
      const available = await checkUsernameAvailability(formData.username, user?.id);
      setUsernameAvailable(available);
      setCheckingUsername(false);
    };

    const timeoutId = setTimeout(checkUsername, 500);
    return () => clearTimeout(timeoutId);
  }, [formData.username]);

  const loadUserData = async () => {
    try {
      const currentUser = getCurrentUser();
      const userData = await getUserData(currentUser.uid);
      setUser(userData);
      setFormData({
        displayName: userData.displayName || '',
        username: userData.username || '',
        bio: userData.bio || '',
      });
    } catch (error) {
      // Silent fail
    }
  };

  const handleSave = async () => {
    const newErrors = { displayName: '', username: '' };

    const displayNameValidation = validateDisplayName(formData.displayName);
    if (!displayNameValidation.valid) {
      newErrors.displayName = displayNameValidation.message;
    }

    const usernameValidation = validateUsername(formData.username);
    if (!usernameValidation.valid) {
      newErrors.username = usernameValidation.message;
    } else if (usernameAvailable === false) {
      newErrors.username = 'Username is already taken';
    }

    setErrors(newErrors);
    if (newErrors.displayName || newErrors.username) return;

    setSaving(true);
    try {
      const currentUser = getCurrentUser();

      if (localPhotoUri) {
        await updateAvatar(currentUser.uid, localPhotoUri);
      }

      await completeProfile(currentUser.uid, formData);
      navigation.goBack();
    } catch (error) {
      setErrors({ ...errors, username: 'Failed to update profile' });
    } finally {
      setSaving(false);
    }
  };

  const handleChangeAvatar = async () => {
    try {
      const image = await ImagePicker.openPicker({
        width: 400,
        height: 400,
        cropping: true,
        cropperCircleOverlay: true,
        compressImageQuality: 0.8,
        mediaType: 'photo',
      });

      if (!image) return;

      setLocalPhotoUri(image.path);
    } catch (error) {
      // Silent fail
    }
  };

  if (!user) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#000000" />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.headerButton}>
          <Icon name="arrow-back" size={25} color="#000000" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Edit Profile</Text>
        <TouchableOpacity
          onPress={handleSave}
          disabled={saving}
          style={[styles.headerButton, styles.saveButton]}
        >
          {saving ? (
            <ActivityIndicator size="small" color="#000000" />
          ) : (
            <Icon name="checkmark" size={28} color="#000000" />
          )}
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.avatarSection}>
          <TouchableOpacity
            onPress={handleChangeAvatar}
            activeOpacity={0.9}
            disabled={saving}
            style={styles.avatarTouchable}
          >
            <View style={styles.avatarWrapper}>
              {localPhotoUri ? (
                <Image source={{ uri: localPhotoUri }} style={styles.avatar} />
              ) : user.photoUrl ? (
                <Image source={{ uri: user.photoUrl }} style={styles.avatar} />
              ) : (
                <View style={[styles.avatar, styles.avatarPlaceholder]}>
                  <Icon name="person" size={60} color="#D1D5DB" />
                </View>
              )}
              <View style={styles.cameraOverlay}>
                <Icon name="camera" size={32} color="#FFFFFF" />
              </View>
            </View>
          </TouchableOpacity>
          <Text style={styles.avatarHint}>Tap to change photo</Text>
        </View>

        <View style={styles.formContainer}>

          <View style={styles.inputWrapper}>
            <Text style={styles.label}>Email</Text>
            <TextInput
              style={styles.input}
              editable={false}
              placeholder={`${user.email}`}
              placeholderTextColor="#9CA3AF"
            />
          </View>

          <View style={styles.inputWrapper}>
            <Text style={styles.label}>Display Name</Text>
            <TextInput
              style={[styles.input, errors.displayName && styles.inputError]}
              value={formData.displayName}
              onChangeText={(text) => {
                setFormData(prev => ({ ...prev, displayName: text }));
                setErrors(prev => ({ ...prev, displayName: '' }));
              }}
              placeholder="Enter your display name"
              placeholderTextColor="#9CA3AF"
              editable={!saving}
            />
            {errors.displayName ? (
              <Text style={styles.errorText}>{errors.displayName}</Text>
            ) : null}
          </View>

          <View style={styles.inputWrapper}>
            <Text style={styles.label}>Username</Text>
            <View style={[styles.inputWithPrefix, errors.username && styles.inputError]}>
              <Text style={styles.prefix}>@</Text>
              <TextInput
                style={styles.inputWithPrefixText}
                value={formData.username}
                onChangeText={(text) => {
                  setFormData(prev => ({ ...prev, username: text.toLowerCase().replace(/\s/g, '') }));
                  setErrors(prev => ({ ...prev, username: '' }));
                }}
                placeholder="username"
                placeholderTextColor="#9CA3AF"
                autoCapitalize="none"
                autoCorrect={false}
                editable={!saving}
              />
              {checkingUsername ? (
                <ActivityIndicator size="small" color="#9CA3AF" style={styles.inputIcon} />
              ) : usernameAvailable === true && formData.username.length >= 3 ? (
                <Icon name="checkmark-circle" size={20} color="#10B981" style={styles.inputIcon} />
              ) : usernameAvailable === false ? (
                <Icon name="close-circle" size={20} color="#EF4444" style={styles.inputIcon} />
              ) : null}
            </View>
            {errors.username ? (
              <Text style={styles.errorText}>{errors.username}</Text>
            ) : null}
          </View>

          <View style={styles.inputWrapper}>
            <Text style={styles.label}>Bio</Text>
            <TextInput
              style={[styles.input, styles.bioInput]}
              value={formData.bio}
              onChangeText={(text) => setFormData(prev => ({ ...prev, bio: text }))}
              placeholder="Tell us about yourself..."
              placeholderTextColor="#9CA3AF"
              multiline
              numberOfLines={4}
              textAlignVertical="top"
              editable={!saving}
              maxLength={150}
            />
            <Text style={styles.charCount}>{formData.bio.length}/150</Text>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  headerButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#000000',
    letterSpacing: -0.5,
  },
  saveButton: {
    opacity: 1,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 40,
  },
  avatarSection: {
    alignItems: 'center',
    paddingVertical: 20,
    gap: 12,
  },
  avatarTouchable: {
    position: 'relative',
  },
  avatarWrapper: {
    position: 'relative',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.25,
    shadowRadius: 24,
    elevation: 16,
  },
  avatarHint: {
    fontSize: 14,
    color: '#6B7280',
    fontWeight: '500',
  },
  avatar: {
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: '#F9FAFB',
  },
  avatarPlaceholder: {
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#E5E7EB',
    borderStyle: 'dashed',
  },
  cameraOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    borderRadius: 70,
    justifyContent: 'center',
    alignItems: 'center',
  },
  formContainer: {
    paddingHorizontal: 24,
    gap: 24,
  },
  inputWrapper: {
    gap: 8,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#111827',
    letterSpacing: -0.2,
  },
  input: {
    backgroundColor: '#F9FAFB',
    borderWidth: 1.5,
    borderColor: '#E5E7EB',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 16,
    color: '#000000',
    fontWeight: '400',
  },
  inputError: {
    borderColor: '#EF4444',
  },
  inputWithPrefix: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F9FAFB',
    borderWidth: 1.5,
    borderColor: '#E5E7EB',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 2,
  },
  prefix: {
    fontSize: 16,
    color: '#6B7280',
    fontWeight: '600',
  },
  inputWithPrefixText: {
    flex: 1,
    fontSize: 16,
    color: '#000000',
    fontWeight: '400',
    padding: 0,
    margin: 0,
  },
  inputIcon: {
    marginLeft: 8,
  },
  bioInput: {
    height: 120,
    paddingTop: 14,
    textAlignVertical: 'top',
  },
  charCount: {
    fontSize: 12,
    color: '#9CA3AF',
    textAlign: 'right',
    marginTop: 4,
  },
  errorText: {
    fontSize: 12,
    color: '#EF4444',
    marginTop: 4,
  },
});

export default EditProfileScreen;
