import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/Ionicons';
import { useNavigation } from '@react-navigation/native';
import { useProfileViewModel } from '../../profileViewModel';
import { validatePasswordChange } from '../../profileValidator';

const ChangePasswordScreen = () => {
  const navigation = useNavigation();
  const { changePassword, loading } = useProfileViewModel();

  const [formData, setFormData] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [showPasswords, setShowPasswords] = useState({
    current: false,
    new: false,
    confirm: false,
  });
  const [errors, setErrors] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [focusedInput, setFocusedInput] = useState(null);
  const [passwordRequirements, setPasswordRequirements] = useState({
    minLength: false,
    hasUppercase: false,
    hasLowercase: false,
    hasNumber: false,
    hasSpecialChar: false,
  });

  const checkPasswordRequirements = (pwd) => {
    const requirements = {
      minLength: pwd.length >= 6,
      hasUppercase: /[A-Z]/.test(pwd),
      hasLowercase: /[a-z]/.test(pwd),
      hasNumber: /[0-9]/.test(pwd),
      hasSpecialChar: /[!@#$%^&*(),.?":{}|<>]/.test(pwd),
    };
    setPasswordRequirements(requirements);
    return Object.values(requirements).every(req => req);
  };

  const handleNewPasswordChange = (text) => {
    setFormData(prev => ({ ...prev, newPassword: text }));
    setErrors(prev => ({ ...prev, newPassword: '' }));
    checkPasswordRequirements(text);

    if (formData.confirmPassword && text && formData.confirmPassword !== text) {
      setErrors(prev => ({ ...prev, confirmPassword: 'Passwords do not match' }));
    } else if (formData.confirmPassword && text && formData.confirmPassword === text) {
      setErrors(prev => ({ ...prev, confirmPassword: '' }));
    }
  };

  const handleConfirmPasswordChange = (text) => {
    setFormData(prev => ({ ...prev, confirmPassword: text }));
    if (formData.newPassword && text && text !== formData.newPassword) {
      setErrors(prev => ({ ...prev, confirmPassword: 'Passwords do not match' }));
    } else {
      setErrors(prev => ({ ...prev, confirmPassword: '' }));
    }
  };

  const handleSave = async () => {
    const newErrors = {
      currentPassword: '',
      newPassword: '',
      confirmPassword: '',
    };

    if (!formData.currentPassword) {
      newErrors.currentPassword = 'Current password is required';
    }

    const passwordValidation = validatePasswordChange(formData.newPassword);
    if (!passwordValidation.valid) {
      newErrors.newPassword = passwordValidation.message;
    }

    if (!formData.confirmPassword) {
      newErrors.confirmPassword = 'Please confirm your new password';
    } else if (formData.newPassword !== formData.confirmPassword) {
      newErrors.confirmPassword = 'Passwords do not match';
    }

    if (formData.currentPassword && formData.newPassword && formData.currentPassword === formData.newPassword) {
      newErrors.newPassword = 'New password must be different from current password';
    }

    setErrors(newErrors);
    if (newErrors.currentPassword || newErrors.newPassword || newErrors.confirmPassword) {
      return;
    }

    try {
      await changePassword(formData.currentPassword, formData.newPassword);
      navigation.goBack();
    } catch (error) {
      if (error.code === 'auth/wrong-password' || error.message?.includes('password')) {
        setErrors(prev => ({
          ...prev,
          currentPassword: 'Current password is incorrect',
        }));
      } else if (error.code === 'auth/requires-recent-login') {
        setErrors(prev => ({
          ...prev,
          currentPassword: 'Please sign out and sign in again to change password',
        }));
      } else {
        setErrors(prev => ({
          ...prev,
          newPassword: 'Failed to change password. Please try again.',
        }));
      }
    }
  };

  const allRequirementsMet = Object.values(passwordRequirements).every(req => req);

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.headerButton}>
          <Icon name="arrow-back" size={25} color="#000000" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Change Password</Text>
        <TouchableOpacity
          onPress={handleSave}
          disabled={loading}
          style={[styles.headerButton, styles.saveButton]}
        >
          {loading ? (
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
        <View style={styles.formContainer}>
          <View style={styles.inputWrapper}>
            <Text style={styles.label}>Current Password</Text>
            <View
              style={[
                styles.passwordWrapper,
                focusedInput === 'current' && styles.inputFocused,
                errors.currentPassword && styles.inputError,
              ]}
            >
              <TextInput
                style={styles.passwordInput}
                value={formData.currentPassword}
                onChangeText={(text) => {
                  setFormData(prev => ({ ...prev, currentPassword: text }));
                  setErrors(prev => ({ ...prev, currentPassword: '' }));
                }}
                placeholder="Enter current password"
                placeholderTextColor="#9CA3AF"
                secureTextEntry={!showPasswords.current}
                onFocus={() => setFocusedInput('current')}
                onBlur={() => setFocusedInput(null)}
                editable={!loading}
              />
              <TouchableOpacity
                style={styles.eyeButton}
                onPress={() => setShowPasswords(prev => ({ ...prev, current: !prev.current }))}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <Icon
                  name={showPasswords.current ? 'eye-outline' : 'eye-off-outline'}
                  size={22}
                  color="#6B7280"
                />
              </TouchableOpacity>
            </View>
            {errors.currentPassword ? (
              <Text style={styles.errorText}>{errors.currentPassword}</Text>
            ) : null}
          </View>

          <View style={styles.inputWrapper}>
            <Text style={styles.label}>New Password</Text>
            <View
              style={[
                styles.passwordWrapper,
                focusedInput === 'new' && styles.inputFocused,
                errors.newPassword && styles.inputError,
              ]}
            >
              <TextInput
                style={styles.passwordInput}
                value={formData.newPassword}
                onChangeText={handleNewPasswordChange}
                placeholder="Enter new password"
                placeholderTextColor="#9CA3AF"
                secureTextEntry={!showPasswords.new}
                onFocus={() => setFocusedInput('new')}
                onBlur={() => setFocusedInput(null)}
                editable={!loading}
              />
              <TouchableOpacity
                style={styles.eyeButton}
                onPress={() => setShowPasswords(prev => ({ ...prev, new: !prev.new }))}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <Icon
                  name={showPasswords.new ? 'eye-outline' : 'eye-off-outline'}
                  size={22}
                  color="#6B7280"
                />
              </TouchableOpacity>
            </View>

            {errors.newPassword ? (
              <Text style={styles.errorText}>{errors.newPassword}</Text>
            ) : null}

            {(focusedInput === 'new' || (formData.newPassword.length > 0 && !allRequirementsMet)) && (
              <View style={styles.requirementsContainer}>
                <View style={styles.requirementsColumn}>
                  <View style={styles.requirementRow}>
                    <Icon
                      name={passwordRequirements.minLength ? 'checkmark-circle' : 'close-circle'}
                      size={12}
                      color={passwordRequirements.minLength ? '#10B981' : '#EF4444'}
                    />
                    <Text
                      style={[
                        styles.requirementText,
                        passwordRequirements.minLength && styles.requirementMet,
                      ]}
                    >
                      6+ chars
                    </Text>
                  </View>
                  <View style={styles.requirementRow}>
                    <Icon
                      name={passwordRequirements.hasUppercase ? 'checkmark-circle' : 'close-circle'}
                      size={12}
                      color={passwordRequirements.hasUppercase ? '#10B981' : '#EF4444'}
                    />
                    <Text
                      style={[
                        styles.requirementText,
                        passwordRequirements.hasUppercase && styles.requirementMet,
                      ]}
                    >
                      Uppercase
                    </Text>
                  </View>
                  <View style={styles.requirementRow}>
                    <Icon
                      name={passwordRequirements.hasLowercase ? 'checkmark-circle' : 'close-circle'}
                      size={12}
                      color={passwordRequirements.hasLowercase ? '#10B981' : '#EF4444'}
                    />
                    <Text
                      style={[
                        styles.requirementText,
                        passwordRequirements.hasLowercase && styles.requirementMet,
                      ]}
                    >
                      Lowercase
                    </Text>
                  </View>
                </View>
                <View style={styles.requirementsColumn}>
                  <View style={styles.requirementRow}>
                    <Icon
                      name={passwordRequirements.hasNumber ? 'checkmark-circle' : 'close-circle'}
                      size={12}
                      color={passwordRequirements.hasNumber ? '#10B981' : '#EF4444'}
                    />
                    <Text
                      style={[
                        styles.requirementText,
                        passwordRequirements.hasNumber && styles.requirementMet,
                      ]}
                    >
                      Number
                    </Text>
                  </View>
                  <View style={styles.requirementRow}>
                    <Icon
                      name={passwordRequirements.hasSpecialChar ? 'checkmark-circle' : 'close-circle'}
                      size={12}
                      color={passwordRequirements.hasSpecialChar ? '#10B981' : '#EF4444'}
                    />
                    <Text
                      style={[
                        styles.requirementText,
                        passwordRequirements.hasSpecialChar && styles.requirementMet,
                      ]}
                    >
                      Special
                    </Text>
                  </View>
                </View>
              </View>
            )}
          </View>

          <View style={styles.inputWrapper}>
            <Text style={styles.label}>Confirm New Password</Text>
            <View
              style={[
                styles.passwordWrapper,
                focusedInput === 'confirm' && styles.inputFocused,
                errors.confirmPassword && styles.inputError,
              ]}
            >
              <TextInput
                style={styles.passwordInput}
                value={formData.confirmPassword}
                onChangeText={handleConfirmPasswordChange}
                placeholder="Confirm new password"
                placeholderTextColor="#9CA3AF"
                secureTextEntry={!showPasswords.confirm}
                onFocus={() => setFocusedInput('confirm')}
                onBlur={() => setFocusedInput(null)}
                editable={!loading}
              />
              <TouchableOpacity
                style={styles.eyeButton}
                onPress={() => setShowPasswords(prev => ({ ...prev, confirm: !prev.confirm }))}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <Icon
                  name={showPasswords.confirm ? 'eye-outline' : 'eye-off-outline'}
                  size={22}
                  color="#6B7280"
                />
              </TouchableOpacity>
            </View>
            {errors.confirmPassword ? (
              <Text style={styles.errorText}>{errors.confirmPassword}</Text>
            ) : null}
          </View>

          <View style={styles.infoBox}>
            <Icon name="information-circle-outline" size={20} color="#6B7280" />
            <Text style={styles.infoText}>
              After changing your password, you'll remain signed in on this device.
            </Text>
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
  formContainer: {
    paddingHorizontal: 24,
    paddingTop: 32,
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
  passwordWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F9FAFB',
    borderWidth: 1.5,
    borderColor: '#E5E7EB',
    borderRadius: 12,
    paddingRight: 4,
  },
  passwordInput: {
    flex: 1,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 16,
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
  eyeButton: {
    padding: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  errorText: {
    fontSize: 12,
    color: '#EF4444',
    marginTop: 4,
  },
  requirementsContainer: {
    marginTop: 8,
    flexDirection: 'row',
    gap: 12,
    paddingHorizontal: 4,
  },
  requirementsColumn: {
    flex: 1,
    gap: 6,
  },
  requirementRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  requirementText: {
    fontSize: 10,
    color: '#6B7280',
    fontWeight: '400',
    flex: 1,
  },
  requirementMet: {
    color: '#10B981',
    fontWeight: '500',
  },
  infoBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#F9FAFB',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 12,
    padding: 16,
    gap: 12,
    marginTop: 8,
  },
  infoText: {
    flex: 1,
    fontSize: 13,
    color: '#6B7280',
    lineHeight: 18,
    fontWeight: '400',
  },
});

export default ChangePasswordScreen;
