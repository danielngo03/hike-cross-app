import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  ScrollView,
  ActivityIndicator,
  Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import ImagePicker from 'react-native-image-crop-picker';
import Icon from 'react-native-vector-icons/Ionicons';
import { useProfileViewModel } from '../../profileViewModel';
import { getCurrentUser, signOut } from '../../../../utils/authHelper';
import {
  validateDisplayName,
  validateUsername,
  capitalizeDisplayName,
  generateUsernameFromEmail,
  generateUsernameSuggestions,
} from '../../profileValidator';

const CompleteProfileScreen = () => {
  const [displayName, setDisplayName] = useState('');
  const [username, setUsername] = useState('');
  const [photoUri, setPhotoUri] = useState(null);

  const [checkingUsername, setCheckingUsername] = useState(false);
  const [usernameAvailable, setUsernameAvailable] = useState(null);
  const [usernameError, setUsernameError] = useState('');
  const [displayNameError, setDisplayNameError] = useState('');
  const [photoError, setPhotoError] = useState('');
  const [focusedInput, setFocusedInput] = useState(null);

  const {
    updateAvatar,
    checkUsernameAvailability,
    completeProfile,
    getUserData,
    loading,
  } = useProfileViewModel();
  const currentUser = getCurrentUser();

  useEffect(() => {
    const loadUserData = async () => {
      if (currentUser) {
        try {
          const userDoc = await getUserData(currentUser.uid);

          if (userDoc) {
            if (userDoc.username) {
              setUsername(userDoc.username);
              setUsernameAvailable(true);
            } else {
              const generatedUsername = generateUsernameFromEmail(
                currentUser.email,
              );
              setUsername(generatedUsername);
              const isAvailable = await checkUsernameAvailability(
                generatedUsername,
              );
              setUsernameAvailable(isAvailable);

              if (!isAvailable) {
                const suggestions =
                  generateUsernameSuggestions(generatedUsername);
                const firstSuggestion = suggestions[0];
                setUsername(firstSuggestion);
                const isSuggestionAvailable = await checkUsernameAvailability(
                  firstSuggestion,
                );
                setUsernameAvailable(isSuggestionAvailable);
              }
            }
            if (userDoc.displayName) {
              setDisplayName(userDoc.displayName);
            }
            if (userDoc.photoUrl && !photoUri) {
              setPhotoUri(userDoc.photoUrl);
            }
          }
        } catch (error) {
          setDisplayNameError('Failed to load user data');
        }
      }
    };

    loadUserData();
  }, []);

  useEffect(() => {
    if (!username || username.length < 3) {
      setUsernameAvailable(null);
      setUsernameError('');
      return;
    }

    const timer = setTimeout(async () => {
      await checkUsername(username);
    }, 800);

    return () => clearTimeout(timer);
  }, [username]);

  const checkUsername = async usernameToCheck => {
    try {
      setCheckingUsername(true);
      setUsernameError('');
      const validation = validateUsername(usernameToCheck);
      if (!validation.valid) {
        setUsernameError(validation.message);
        setUsernameAvailable(false);
        setCheckingUsername(false);
        return;
      }
      const isAvailable = await checkUsernameAvailability(
        usernameToCheck.toLowerCase(),
        currentUser?.uid,
      );

      setUsernameAvailable(isAvailable);
      if (!isAvailable) {
        setUsernameError('Username already taken');
      }
      setCheckingUsername(false);
    } catch (error) {
      setUsernameError('Error checking username');
      setCheckingUsername(false);
    }
  };

  const handlePickImage = async () => {
    setPhotoError('');
    try {
      const image = await ImagePicker.openPicker({
        width: 400,
        height: 400,
        cropping: true,
        cropperCircleOverlay: true,
        compressImageQuality: 0.8,
        mediaType: 'photo',
        includeBase64: false,
      });
      setPhotoUri(image.path);
      setPhotoError('');
    } catch (error) {
      if (error.code !== 'E_PICKER_CANCELLED') {
        setPhotoError('Failed to pick image');
      }
    }
  };

  const handleBack = async () => {
    try {
      if (currentUser?.email) {
        await AsyncStorage.setItem('lastEnteredEmail', currentUser.email);
      }
      await new Promise(resolve => setTimeout(resolve, 100));
      await signOut();
    } catch (error) {
      await signOut();
    }
  };

  const handleComplete = async () => {
    const trimmedDisplayName = displayName.trim();
    const trimmedUsername = username.trim().toLowerCase();
    const displayNameValidation = validateDisplayName(trimmedDisplayName);
    if (!displayNameValidation.valid) {
      setDisplayNameError(displayNameValidation.message);
      return;
    }
    const usernameValidation = validateUsername(trimmedUsername);
    if (!usernameValidation.valid) {
      setUsernameError(usernameValidation.message);
      return;
    }

    if (!usernameAvailable) {
      setUsernameError(usernameError || 'Username is not available');
      return;
    }

    try {
      let photoUrl = null;
      if (photoUri && photoUri.startsWith('file://')) {
        try {
          const result = await updateAvatar(currentUser.uid, photoUri);
          photoUrl = result.url;
        } catch (uploadError) {
          setPhotoError('Failed to upload photo');
          photoUrl = null;
        }
      } else if (
        photoUri &&
        (photoUri.startsWith('http://') || photoUri.startsWith('https://'))
      ) {
        photoUrl = photoUri;
      }

      await completeProfile(currentUser.uid, {
        displayName: trimmedDisplayName,
        username: trimmedUsername,
        photoUrl: photoUrl,
      });
    } catch (error) {
      setDisplayNameError(error.message || 'Failed to complete profile');
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView behavior="height" style={styles.container}>
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.formContainer}>
            <TouchableOpacity style={styles.backButton} onPress={handleBack}>
              <Icon name="arrow-back" size={20} color="#6B7280" />
              <Text style={styles.backButtonText}>Back</Text>
            </TouchableOpacity>
            <View style={styles.header}>
              <Text style={styles.title}>Complete Your Profile</Text>
              <Text style={styles.subtitle}>
                Just a few more details to get started
              </Text>
            </View>
            <View style={styles.photoSection}>
              <TouchableOpacity
                style={styles.photoButton}
                onPress={handlePickImage}
                disabled={loading}
              >
                {photoUri ? (
                  <Image
                    source={{ uri: photoUri }}
                    style={styles.photoPreview}
                    resizeMode="cover"
                  />
                ) : (
                  <View style={styles.photoPlaceholder}>
                    <Icon name="camera-outline" size={40} color="#9CA3AF" />
                  </View>
                )}
                {loading && (
                  <View style={styles.uploadingOverlay}>
                    <ActivityIndicator color="#FFFFFF" />
                  </View>
                )}
              </TouchableOpacity>
              <Text style={styles.photoLabel}>
                {photoUri
                  ? 'Tap to change photo'
                  : 'Tap to add photo (optional)'}
              </Text>
              {photoError ? (
                <Text style={styles.errorText}>{photoError}</Text>
              ) : null}
            </View>
            <View style={styles.inputGroup}>
              <Text style={styles.label}>DISPLAY NAME</Text>
              <TextInput
                style={[
                  styles.input,
                  focusedInput === 'displayName' && styles.inputFocused,
                  !!displayNameError && styles.inputError,
                ]}
                placeholder="Your name"
                placeholderTextColor="#9CA3AF"
                value={displayName}
                onChangeText={text => {
                  const capitalized = capitalizeDisplayName(text);
                  setDisplayName(capitalized);
                  setDisplayNameError('');
                  const validation = validateDisplayName(capitalized);
                  if (!validation.valid && capitalized.length > 0) {
                    setDisplayNameError(validation.message);
                  }
                }}
                onFocus={() => setFocusedInput('displayName')}
                onBlur={() => setFocusedInput(null)}
                editable={!loading}
              />
              {displayNameError ? (
                <Text style={styles.errorText}>{displayNameError}</Text>
              ) : null}
            </View>
            <View style={styles.inputGroup}>
              <Text style={styles.label}>USERNAME</Text>
              <View style={styles.inputWrapper}>
                <TextInput
                  style={[
                    styles.input,
                    focusedInput === 'username' && styles.inputFocused,
                    !!usernameError && styles.inputError,
                    usernameAvailable && styles.inputSuccess,
                  ]}
                  placeholder="username123"
                  placeholderTextColor="#9CA3AF"
                  value={username}
                  onChangeText={text => {
                    const sanitized = text
                      .toLowerCase()
                      .replace(/[^a-z0-9._]/g, '');
                    setUsername(sanitized);
                    setUsernameAvailable(null);
                    setUsernameError('');
                    const validation = validateUsername(sanitized);
                    if (!validation.valid && sanitized.length > 0) {
                      setUsernameError(validation.message);
                      return;
                    }
                    setUsernameError('');
                  }}
                  onFocus={() => setFocusedInput('username')}
                  onBlur={() => setFocusedInput(null)}
                  editable={!loading}
                  autoCapitalize="none"
                />
                {checkingUsername && (
                  <View style={styles.inputIcon}>
                    <ActivityIndicator size="small" color="#6B7280" />
                  </View>
                )}
                {!checkingUsername && usernameAvailable === true && (
                  <View style={styles.inputIcon}>
                    <Icon name="checkmark-circle" size={20} color="#10B981" />
                  </View>
                )}
                {!checkingUsername && usernameAvailable === false && (
                  <View style={styles.inputIcon}>
                    <Icon name="close-circle" size={20} color="#EF4444" />
                  </View>
                )}
              </View>
              {usernameError ? (
                <Text style={styles.errorText}>{usernameError}</Text>
              ) : null}
              {usernameAvailable && !usernameError ? (
                <Text style={styles.successText}>Username available!</Text>
              ) : null}
            </View>
            <TouchableOpacity
              style={[
                styles.completeButton,
                (loading || !displayName.trim() || !usernameAvailable) &&
                  styles.buttonDisabled,
              ]}
              onPress={handleComplete}
              disabled={loading || !displayName.trim() || !usernameAvailable}
              activeOpacity={0.9}
            >
              {loading ? (
                <ActivityIndicator color="#FFFFFF" size="small" />
              ) : (
                <Text style={styles.completeButtonText}>Complete Profile</Text>
              )}
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  container: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
  },
  formContainer: {
    flex: 1,
    paddingHorizontal: 24,
    paddingTop: 20,
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 20,
    gap: 8,
  },
  backButtonText: {
    fontSize: 14,
    color: '#6B7280',
    fontWeight: '500',
  },
  header: {
    marginBottom: 40,
    alignItems: 'center',
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    color: '#000000',
    marginBottom: 8,
    letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: 14,
    color: '#6B7280',
    textAlign: 'center',
  },
  photoSection: {
    alignItems: 'center',
    marginBottom: 32,
  },
  photoButton: {
    width: 120,
    height: 120,
    borderRadius: 60,
    overflow: 'hidden',
    marginBottom: 12,
  },
  photoPlaceholder: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: '#F3F4F6',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#E5E7EB',
    borderStyle: 'dashed',
  },
  photoPreview: {
    width: 120,
    height: 120,
    borderRadius: 60,
  },
  uploadingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  photoLabel: {
    fontSize: 13,
    color: '#6B7280',
    marginTop: 4,
  },
  inputGroup: {
    marginBottom: 20,
  },
  label: {
    fontSize: 11,
    fontWeight: '600',
    color: '#000000',
    marginBottom: 8,
    letterSpacing: 1.2,
  },
  inputWrapper: {
    position: 'relative',
  },
  input: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#D1D5DB',
    borderRadius: 12,
    paddingVertical: 14,
    paddingHorizontal: 16,
    paddingRight: 50,
    fontSize: 15,
    color: '#000000',
    fontWeight: '400',
  },
  inputFocused: {
    borderColor: '#000000',
    borderWidth: 2,
  },
  inputError: {
    borderColor: '#EF4444',
    borderWidth: 2,
  },
  inputSuccess: {
    borderColor: '#10B981',
    borderWidth: 2,
  },
  inputIcon: {
    position: 'absolute',
    right: 16,
    top: 0,
    bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
  },
  errorText: {
    fontSize: 12,
    color: '#EF4444',
    marginTop: 6,
    marginLeft: 4,
  },
  successText: {
    fontSize: 12,
    color: '#10B981',
    marginTop: 6,
    marginLeft: 4,
  },
  completeButton: {
    backgroundColor: '#000000',
    borderRadius: 12,
    paddingVertical: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 20,
    marginBottom: 20,
    elevation: 3,
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  completeButtonText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#FFFFFF',
    letterSpacing: 0.3,
  },
});

export default CompleteProfileScreen;
