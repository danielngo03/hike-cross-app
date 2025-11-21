import React, { useState, useRef, useEffect } from 'react';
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
import Icon from 'react-native-vector-icons/Ionicons';
import { useAuthViewModel } from '../authViewModel';
import { validateEmail } from '../authValidator';

const LoginScreen = ({ navigation, route }) => {
  const { email: routeEmail } = route.params || {};
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [focusedInput, setFocusedInput] = useState(null);
  const [emailError, setEmailError] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [emailExists, setEmailExists] = useState(null);
  const [emailCheckLoading, setEmailCheckLoading] = useState(false);
  const { loading, login, checkEmailExists } = useAuthViewModel();

  // Ref for debouncing email check
  const emailCheckTimeoutRef = useRef(null);

  useEffect(() => {
    const loadEmail = async () => {
      let emailToLoad = routeEmail;

      if (!emailToLoad) {
        const savedEmail = await AsyncStorage.getItem('lastEnteredEmail');
        if (savedEmail) {
          emailToLoad = savedEmail;
          await AsyncStorage.removeItem('lastEnteredEmail');
        }
      }

      if (emailToLoad && emailToLoad.trim()) {
        setEmail(emailToLoad);
        const checkEmail = async () => {
          try {
            setEmailCheckLoading(true);
            const result = await checkEmailExists(emailToLoad.trim());
            if (result.exists) {
              setEmailExists(true);
            } else {
              setEmailExists(false);
            }
            setEmailCheckLoading(false);
          } catch (err) {
            setEmailCheckLoading(false);
            setEmailError('Unable to verify email. Please try again.');
          }
        };
        checkEmail();
      }
    };

    loadEmail();
  }, [routeEmail]);
  useEffect(() => {
    return () => {
      if (emailCheckTimeoutRef.current) {
        clearTimeout(emailCheckTimeoutRef.current);
      }
    };
  }, []);

  const handleEmailChange = text => {
    setEmail(text);
    setEmailExists(null);
    setPassword('');
    setPasswordError('');
    if (emailCheckTimeoutRef.current) {
      clearTimeout(emailCheckTimeoutRef.current);
      emailCheckTimeoutRef.current = null;
    }
    if (text.length > 0) {
      const emailValidation = validateEmail(text);
      if (!emailValidation.valid) {
        setEmailError(emailValidation.message);
        setEmailCheckLoading(false);
      } else {
        setEmailError('');
        setEmailCheckLoading(true);
        emailCheckTimeoutRef.current = setTimeout(async () => {
          try {
            const result = await checkEmailExists(text.trim());
            setEmailExists(result.exists);
            setEmailCheckLoading(false);
          } catch (err) {
            setEmailCheckLoading(false);
            setEmailError('Unable to verify email. Please try again.');
          }
        }, 800);
      }
    } else {
      setEmailError('');
      setEmailCheckLoading(false);
    }
  };

  const handleContinue = () => {
    const emailValidation = validateEmail(email.trim());
    if (!emailValidation.valid) {
      setEmailError(emailValidation.message);
      return;
    }
    navigation.navigate('Register', { email: email.trim() });
  };

  const handleLogin = async () => {
    if (!password) {
      setPasswordError('Please enter your password');
      return;
    }
    if (password.length < 6) {
      setPasswordError(
        'Incorrect password. Please try again or tap "Forgot Password?"',
      );
      return;
    }

    try {
      await login(email, password);
    } catch (err) {
      const errorCode = err.code || err.message;

      if (
        errorCode.includes('wrong-password') ||
        errorCode.includes('invalid-credential')
      ) {
        setPasswordError(
          'Incorrect password. Please try again or tap "Forgot Password?"',
        );
      } else if (
        errorCode.includes('user-not-found') ||
        errorCode.includes('User not found')
      ) {
        setEmailError(
          'No account found with this email. Please create a new account.',
        );
      } else if (errorCode.includes('invalid-email')) {
        setEmailError('Please enter a valid email address.');
      } else if (errorCode.includes('too-many-requests')) {
        setPasswordError(
          'Too many failed attempts. Please try again later or tap "Forgot Password?"',
        );
      } else if (errorCode.includes('network-request-failed')) {
        setPasswordError(
          'Network error. Please check your internet connection.',
        );
      } else {
        setPasswordError(
          'Incorrect password. Please try again or tap "Forgot Password?"',
        );
      }
    }
  };

  const handlePasswordChange = text => {
    setPassword(text);
    setPasswordError('');
  };

  const togglePasswordVisibility = () => {
    setShowPassword(!showPassword);
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        behavior="height"
        style={styles.container}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.topSection}>
            <View style={styles.logoContainer}>
              <Image
                source={require('../../../assets/logo.png')}
                style={styles.logo}
                resizeMode="contain"
              />
            </View>
            <Text style={styles.brandText}>M-HIKE</Text>
            <Text style={styles.tagline}>Explore. Track. Share.</Text>
          </View>

          <View style={styles.formContainer}>
            <Text style={styles.formTitle}>Welcome</Text>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>EMAIL</Text>
              <View style={styles.inputWrapper}>
                <TextInput
                  style={[
                    styles.input,
                    focusedInput === 'email' && styles.inputFocused,
                    emailError && styles.inputError,
                    emailExists === true && styles.inputSuccess,
                  ]}
                  placeholder="your.email@example.com"
                  placeholderTextColor="#9CA3AF"
                  keyboardType="email-address"
                  autoCapitalize="none"
                  value={email}
                  onChangeText={handleEmailChange}
                  onFocus={() => setFocusedInput('email')}
                  onBlur={() => setFocusedInput(null)}
                  editable={!loading}
                />
                {emailCheckLoading && (
                  <View style={styles.inputIcon}>
                    <ActivityIndicator size="small" color="#6B7280" />
                  </View>
                )}
                {!emailCheckLoading && emailExists === true && (
                  <View style={styles.inputIcon}>
                    <Icon name="checkmark-circle" size={20} color="#10B981" />
                  </View>
                )}
                {!emailCheckLoading && emailExists === false && (
                  <View style={styles.inputIcon}>
                    <Icon name="close-circle" size={20} color="#EF4444" />
                  </View>
                )}
              </View>

              {emailError ? (
                <Text style={styles.errorText}>{emailError}</Text>
              ) : null}
              {!emailError && emailExists === false && (
                <Text style={styles.infoText}>
                  No account found. Create a new account below.
                </Text>
              )}
            </View>

            {emailExists === true && (
              <>
                <View style={styles.inputGroup}>
                  <Text style={styles.label}>PASSWORD</Text>
                  <View
                    style={[
                      styles.passwordWrapper,
                      focusedInput === 'password' && styles.inputFocused,
                      passwordError && styles.inputError,
                    ]}
                  >
                    <TextInput
                      style={styles.passwordInput}
                      placeholder="Enter your password"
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
                      onPress={togglePasswordVisibility}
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
                </View>

                <TouchableOpacity
                  style={[
                    styles.signInButton,
                    (loading || !password) && styles.buttonDisabled,
                  ]}
                  onPress={handleLogin}
                  disabled={loading || !password}
                  activeOpacity={0.9}
                >
                  {loading ? (
                    <ActivityIndicator color="#FFFFFF" size="small" />
                  ) : (
                    <Text style={styles.signInButtonText}>Sign In</Text>
                  )}
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.forgotPasswordButton}
                  onPress={() =>
                    navigation.navigate('ForgotPassword', {
                      email: email.trim(),
                    })
                  }
                  activeOpacity={0.7}
                >
                  <Text style={styles.forgotPasswordText}>
                    Forgot Password?
                  </Text>
                </TouchableOpacity>
              </>
            )}

            {emailExists === false && (
              <TouchableOpacity
                style={[
                  styles.createAccountButton,
                  (loading || emailCheckLoading || !!emailError) &&
                    styles.buttonDisabled,
                ]}
                onPress={handleContinue}
                disabled={loading || emailCheckLoading || !!emailError}
                activeOpacity={0.9}
              >
                {loading ? (
                  <ActivityIndicator color="#FFFFFF" size="small" />
                ) : (
                  <Text style={styles.createAccountButtonText}>
                    Create Account
                  </Text>
                )}
              </TouchableOpacity>
            )}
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
  topSection: {
    alignItems: 'center',
    paddingTop: 50,
    paddingBottom: 30,
    paddingHorizontal: 24,
  },
  logoContainer: {
    marginBottom: 16,
  },
  logo: {
    width: 80,
    height: 80,
    borderRadius: 20,
  },
  brandText: {
    fontSize: 24,
    fontWeight: '700',
    color: '#000000',
    letterSpacing: 3,
    marginBottom: 4,
  },
  tagline: {
    fontSize: 13,
    color: '#6B7280',
    letterSpacing: 1,
    fontWeight: '400',
  },
  formContainer: {
    flex: 1,
    paddingHorizontal: 24,
    paddingTop: 20,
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
  inputIcon: {
    position: 'absolute',
    right: 16,
    top: 0,
    bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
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
  errorText: {
    fontSize: 12,
    color: '#EF4444',
    marginTop: 6,
    marginLeft: 4,
  },
  infoText: {
    fontSize: 12,
    color: '#6B7280',
    marginTop: 6,
    marginLeft: 4,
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
  eyeButton: {
    padding: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  signInButton: {
    backgroundColor: '#000000',
    borderRadius: 12,
    paddingVertical: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
    elevation: 3,
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  signInButtonText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#FFFFFF',
    letterSpacing: 0.3,
  },
  forgotPasswordButton: {
    alignItems: 'center',
    paddingVertical: 12,
    marginBottom: 20,
  },
  forgotPasswordText: {
    fontSize: 14,
    color: '#6B7280',
    fontWeight: '500',
  },
  createAccountButton: {
    backgroundColor: '#000000',
    borderRadius: 12,
    paddingVertical: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 12,
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 3,
    elevation: 3,
  },
  createAccountButtonText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#FFFFFF',
    letterSpacing: 0.3,
  },
});

export default LoginScreen;
