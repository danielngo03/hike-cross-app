import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  ScrollView,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/Ionicons';
import { useAuthViewModel } from '../authViewModel';
import { validatePasswordRegister } from '../authValidator';

const RegisterScreen = ({ navigation, route }) => {
  const { email } = route.params || {};

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [focusedInput, setFocusedInput] = useState(null);
  const [confirmPasswordError, setConfirmPasswordError] = useState('');
  const [passwordRequirements, setPasswordRequirements] = useState({
    minLength: false,
    hasUppercase: false,
    hasLowercase: false,
    hasNumber: false,
    hasSpecialChar: false,
  });
  const { loading, register } = useAuthViewModel();
  const [passwordError, setPasswordError] = useState('');
  const [emailError, setEmailError] = useState('');
  const [countdown, setCountdown] = useState(null);

  React.useEffect(() => {
    if (!email) {
      navigation.replace('Login');
    }
  }, [email]);

  React.useEffect(() => {
    if (countdown === null) return;

    if (countdown === 0) {
      navigation.navigate('Login', { email: email });
      return;
    }

    const timer = setTimeout(() => {
      setCountdown(countdown - 1);
    }, 1000);

    return () => clearTimeout(timer);
  }, [countdown]);

  const checkPasswordRequirements = pwd => {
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

  const handlePasswordChange = text => {
    setPassword(text);
    setPasswordError('');
    checkPasswordRequirements(text);
    if (confirmPassword && text && confirmPassword !== text) {
      setConfirmPasswordError('Passwords do not match');
    } else if (confirmPassword && text && confirmPassword === text) {
      setConfirmPasswordError('');
    }
  };

  const handleConfirmPasswordChange = text => {
    setConfirmPassword(text);
    if (password && text && text !== password) {
      setConfirmPasswordError('Passwords do not match');
    } else {
      setConfirmPasswordError('');
    }
  };

  const handleRegister = async () => {
    const passwordValidation = validatePasswordRegister(password);
    if (!passwordValidation.valid) {
      setPasswordError(passwordValidation.message);
      return;
    }
    if (!confirmPassword) {
      setConfirmPasswordError('Please confirm your password');
      return;
    }
    if (password !== confirmPassword) {
      setConfirmPasswordError('Passwords do not match');
      return;
    }

    try {
      await register(email, password, '');
    } catch (err) {
      if (err.code === 'auth/email-already-in-use') {
        setEmailError(
          'This email is already registered. Redirecting to login...',
        );
        setCountdown(5);
      } else if (err.code === 'auth/network-request-failed') {
        setPasswordError(
          'Network error. Please check your internet connection.',
        );
      } else {
        setPasswordError('Registration failed. Please try again.');
      }
    }
  };

  const allRequirementsMet = Object.values(passwordRequirements).every(
    req => req,
  );

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView behavior="height" style={styles.container}>
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.formContainer}>
            <TouchableOpacity
              style={styles.backButton}
              onPress={() => navigation.goBack()}
            >
              <Icon name="arrow-back" size={20} color="#6B7280" />
              <Text style={styles.backButtonText}>Back</Text>
            </TouchableOpacity>

            <Text style={styles.formTitle}>Create Account</Text>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>EMAIL</Text>
              <View style={[
                styles.emailDisplay,
                !!emailError && styles.emailDisplayError,
              ]}>
                <Text style={styles.emailDisplayText}>{email}</Text>
                <Icon name="lock-closed" size={16} color="#6B7280" />
              </View>
              {emailError ? (
                <View style={styles.errorContainer}>
                  <Text style={styles.errorText}>{emailError}</Text>
                  {countdown !== null && countdown > 0 && (
                    <Text style={styles.countdownText}>({countdown}s)</Text>
                  )}
                </View>
              ) : null}
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>PASSWORD</Text>
              <View
                style={[
                  styles.passwordWrapper,
                  focusedInput === 'password' && styles.inputFocused,
                  !!passwordError && styles.inputError,
                ]}
              >
                <TextInput
                  style={styles.passwordInput}
                  placeholder="Create a password"
                  placeholderTextColor="#9CA3AF"
                  secureTextEntry={!showPassword}
                  value={password}
                  onChangeText={handlePasswordChange}
                  onFocus={() => setFocusedInput('password')}
                  onBlur={() => setFocusedInput(null)}
                  editable={!loading}
                />
                <TouchableOpacity
                  style={styles.eyeButton}
                  onPress={() => setShowPassword(!showPassword)}
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                >
                  <Icon
                    name={showPassword ? 'eye-outline' : 'eye-off-outline'}
                    size={22}
                    color="#6B7280"
                  />
                </TouchableOpacity>
              </View>

              {passwordError ? (
                <Text style={styles.errorText}>{passwordError}</Text>
              ) : null}

              {(focusedInput === 'password' ||
                (password.length > 0 && !allRequirementsMet)) && (
                <View style={styles.requirementsContainer}>
                  <View style={styles.requirementsColumn}>
                    <View style={styles.requirementRow}>
                      <Icon
                        name={
                          passwordRequirements.minLength
                            ? 'checkmark-circle'
                            : 'close-circle'
                        }
                        size={12}
                        color={
                          passwordRequirements.minLength ? '#10B981' : '#EF4444'
                        }
                      />
                      <Text
                        style={[
                          styles.requirementText,
                          passwordRequirements.minLength &&
                            styles.requirementMet,
                        ]}
                      >
                        6+ chars
                      </Text>
                    </View>
                    <View style={styles.requirementRow}>
                      <Icon
                        name={
                          passwordRequirements.hasUppercase
                            ? 'checkmark-circle'
                            : 'close-circle'
                        }
                        size={12}
                        color={
                          passwordRequirements.hasUppercase
                            ? '#10B981'
                            : '#EF4444'
                        }
                      />
                      <Text
                        style={[
                          styles.requirementText,
                          passwordRequirements.hasUppercase &&
                            styles.requirementMet,
                        ]}
                      >
                        Uppercase
                      </Text>
                    </View>
                    <View style={styles.requirementRow}>
                      <Icon
                        name={
                          passwordRequirements.hasLowercase
                            ? 'checkmark-circle'
                            : 'close-circle'
                        }
                        size={12}
                        color={
                          passwordRequirements.hasLowercase
                            ? '#10B981'
                            : '#EF4444'
                        }
                      />
                      <Text
                        style={[
                          styles.requirementText,
                          passwordRequirements.hasLowercase &&
                            styles.requirementMet,
                        ]}
                      >
                        Lowercase
                      </Text>
                    </View>
                  </View>
                  <View style={styles.requirementsColumn}>
                    <View style={styles.requirementRow}>
                      <Icon
                        name={
                          passwordRequirements.hasNumber
                            ? 'checkmark-circle'
                            : 'close-circle'
                        }
                        size={12}
                        color={
                          passwordRequirements.hasNumber ? '#10B981' : '#EF4444'
                        }
                      />
                      <Text
                        style={[
                          styles.requirementText,
                          passwordRequirements.hasNumber &&
                            styles.requirementMet,
                        ]}
                      >
                        Number
                      </Text>
                    </View>
                    <View style={styles.requirementRow}>
                      <Icon
                        name={
                          passwordRequirements.hasSpecialChar
                            ? 'checkmark-circle'
                            : 'close-circle'
                        }
                        size={12}
                        color={
                          passwordRequirements.hasSpecialChar
                            ? '#10B981'
                            : '#EF4444'
                        }
                      />
                      <Text
                        style={[
                          styles.requirementText,
                          passwordRequirements.hasSpecialChar &&
                            styles.requirementMet,
                        ]}
                      >
                        Special
                      </Text>
                    </View>
                  </View>
                </View>
              )}
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>CONFIRM PASSWORD</Text>
              <View
                style={[
                  styles.passwordWrapper,
                  focusedInput === 'confirmPassword' && styles.inputFocused,
                  !!confirmPasswordError && styles.inputError,
                ]}
              >
                <TextInput
                  style={styles.passwordInput}
                  placeholder="Confirm your password"
                  placeholderTextColor="#9CA3AF"
                  secureTextEntry={!showConfirmPassword}
                  value={confirmPassword}
                  onChangeText={handleConfirmPasswordChange}
                  onFocus={() => setFocusedInput('confirmPassword')}
                  onBlur={() => setFocusedInput(null)}
                  editable={!loading}
                />
                <TouchableOpacity
                  style={styles.eyeButton}
                  onPress={() => setShowConfirmPassword(!showConfirmPassword)}
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                >
                  <Icon
                    name={
                      showConfirmPassword ? 'eye-outline' : 'eye-off-outline'
                    }
                    size={22}
                    color="#6B7280"
                  />
                </TouchableOpacity>
              </View>
              {confirmPasswordError ? (
                <Text style={styles.errorText}>{confirmPasswordError}</Text>
              ) : null}
            </View>

            <TouchableOpacity
              style={[
                styles.createButton,
                (loading ||
                  !password ||
                  !confirmPassword ||
                  !!confirmPasswordError ||
                  !allRequirementsMet) &&
                  styles.buttonDisabled,
              ]}
              onPress={handleRegister}
              disabled={
                loading ||
                !password ||
                !confirmPassword ||
                !!confirmPasswordError ||
                !allRequirementsMet
              }
              activeOpacity={0.9}
            >
              {loading ? (
                <ActivityIndicator color="#FFFFFF" size="small" />
              ) : (
                <Text style={styles.createButtonText}>Create Account</Text>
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
    marginBottom: 24,
    gap: 8,
  },
  backButtonText: {
    fontSize: 14,
    color: '#6B7280',
    fontWeight: '500',
  },
  formTitle: {
    fontSize: 28,
    fontWeight: '700',
    color: '#000000',
    marginBottom: 32,
    letterSpacing: -0.5,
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
  emailDisplay: {
    backgroundColor: '#F9FAFB',
    borderWidth: 1.5,
    borderColor: '#E5E7EB',
    borderRadius: 12,
    paddingVertical: 14,
    paddingHorizontal: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  emailDisplayError: {
    borderColor: '#EF4444',
    borderWidth: 2,
  },
  emailDisplayText: {
    fontSize: 15,
    color: '#6B7280',
    fontWeight: '500',
  },
  input: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#D1D5DB',
    borderRadius: 12,
    paddingVertical: 14,
    paddingHorizontal: 16,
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
  errorContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 6,
    marginLeft: 4,
    gap: 4,
  },
  errorText: {
    fontSize: 12,
    color: '#EF4444',
    lineHeight: 16,
  },
  countdownText: {
    fontSize: 12,
    color: '#EF4444',
    fontWeight: '600',
    lineHeight: 16,
  },
  passwordWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#D1D5DB',
    borderRadius: 12,
    paddingRight: 4,
  },
  passwordInput: {
    flex: 1,
    paddingVertical: 14,
    paddingHorizontal: 16,
    fontSize: 15,
    color: '#000000',
    fontWeight: '400',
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
  eyeButton: {
    padding: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  createButton: {
    backgroundColor: '#000000',
    borderRadius: 12,
    paddingVertical: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 12,
    marginBottom: 20,
    elevation: 3,
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  createButtonText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#FFFFFF',
    letterSpacing: 0.3,
  },
});

export default RegisterScreen;
