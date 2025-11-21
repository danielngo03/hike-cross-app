import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Icon from 'react-native-vector-icons/Ionicons';
import { useAuthViewModel } from '../authViewModel';
import { validateEmail } from '../authValidator';

const ForgotPasswordScreen = ({ navigation, route }) => {
  const { email: routeEmail } = route.params || {};
  const [email, setEmail] = useState('');
  const [emailError, setEmailError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [emailSent, setEmailSent] = useState(false);
  const [countdown, setCountdown] = useState(0);
  const [resendCount, setResendCount] = useState(0);
  const { loading, forgotPassword } = useAuthViewModel();

  useEffect(() => {
    if (routeEmail) {
      setEmail(routeEmail);
    }
  }, [routeEmail]);

  useEffect(() => {
    let timer;
    if (countdown > 0) {
      timer = setTimeout(() => setCountdown(countdown - 1), 1000);
    }
    return () => clearTimeout(timer);
  }, [countdown]);

  const handleResetPassword = async () => {
    if (countdown > 0) {
      setEmailError(`Please wait ${countdown} seconds before resending`);
      return;
    }

    const emailValidation = validateEmail(email.trim());
    if (!emailValidation.valid) {
      setEmailError(emailValidation.message);
      return;
    }

    try {
      await forgotPassword(email.trim());

      setEmailSent(true);
      setEmailError('');
      setSuccessMessage('Password reset email sent! Check your inbox.');

      const newResendCount = resendCount + 1;
      setResendCount(newResendCount);

      let waitTime;
      if (newResendCount === 1) {
        waitTime = 60;
      } else if (newResendCount === 2) {
        waitTime = 90;
      } else if (newResendCount === 3) {
        waitTime = 120;
      } else if (newResendCount === 4) {
        waitTime = 180;
      } else {
        waitTime = 300;
      }

      setCountdown(waitTime);
    } catch (err) {
      let errorMessage = 'Unable to send reset email. Please try again.';

      if (err.code === 'auth/user-not-found') {
        errorMessage = 'No account found with this email.';
      } else if (err.code === 'auth/invalid-email') {
        errorMessage = 'Please enter a valid email address.';
      } else if (err.code === 'auth/too-many-requests') {
        errorMessage = 'Too many attempts. Please try again later.';
      } else if (err.code === 'auth/network-request-failed') {
        errorMessage = 'Network error. Check your connection.';
      }

      setEmailError(errorMessage);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
          <TouchableOpacity
            style={styles.backButton}
            onPress={async () => {
              if (email.trim()) {
                await AsyncStorage.setItem('lastEnteredEmail', email.trim());
              }
              navigation.navigate('Login');
            }}
          >
            <Icon name="arrow-back" size={20} color="#6B7280" />
            <Text style={styles.backButtonText}>Back</Text>
          </TouchableOpacity>

          <View style={styles.contentSection}>
            <View style={styles.iconContainer}>
              <Icon name="lock-closed-outline" size={64} color="#000000" />
            </View>

            <Text style={styles.title}>Forgot Password?</Text>

            {!emailSent ? (
              <Text style={styles.description}>
                No worries! We'll send you a link to reset your password.
              </Text>
            ) : (
              <Text style={styles.description}>
                We've sent a password reset link to{'\n'}
                <Text style={styles.emailText}>{email}</Text>
              </Text>
            )}

            <View style={styles.inputGroup}>
              <Text style={styles.label}>EMAIL</Text>
              <View style={styles.inputWrapper}>
                <TextInput
                  style={[
                    styles.input,
                    styles.inputDisabled,
                    emailError && styles.inputError,
                  ]}
                  placeholder="your.email@example.com"
                  placeholderTextColor="#9CA3AF"
                  keyboardType="email-address"
                  autoCapitalize="none"
                  value={email}
                  editable={false}
                />
              </View>
              {emailError ? (
                <Text style={styles.errorText}>{emailError}</Text>
              ) : null}
              {successMessage ? (
                <View style={styles.successContainer}>
                  <Icon name="checkmark-circle" size={16} color="#10B981" />
                  <Text style={styles.successText}>{successMessage}</Text>
                </View>
              ) : null}
            </View>

            {emailSent && (
              <Text style={styles.instructions}>
                Please check your inbox and click the reset link.{'\n'}
                After resetting your password, tap "Back" to return to login.
              </Text>
            )}

            {resendCount >= 2 && (
              <View style={styles.warningContainer}>
                <Icon name="warning" size={16} color="#F59E0B" />
                <Text style={styles.warningText}>
                  {resendCount >= 4
                    ? 'Multiple resend attempts detected. Longer wait required.'
                    : 'Frequent resend attempts increase wait time.'}
                </Text>
              </View>
            )}

            <TouchableOpacity
              style={[
                styles.primaryButton,
                (loading || !email.trim() || countdown > 0) && styles.buttonDisabled,
              ]}
              onPress={handleResetPassword}
              disabled={loading || !email.trim() || countdown > 0}
              activeOpacity={0.9}
            >
              {loading ? (
                <ActivityIndicator color="#FFFFFF" size="small" />
              ) : (
                <>
                  <Icon name={emailSent ? "refresh-outline" : "mail-outline"} size={20} color="#FFFFFF" />
                  <Text style={styles.primaryButtonText}>
                    {countdown > 0
                      ? `Wait ${Math.floor(countdown / 60)}:${(countdown % 60).toString().padStart(2, '0')}`
                      : emailSent
                      ? `Resend Reset Link${resendCount > 1 ? ` (${resendCount} sent)` : ''}`
                      : 'Send Reset Link'}
                  </Text>
                </>
              )}
            </TouchableOpacity>

            {resendCount > 0 && countdown === 0 && (
              <Text style={styles.infoText}>
                {resendCount === 1 && 'Next resend: 90 seconds wait'}
                {resendCount === 2 && 'Next resend: 2 minutes wait'}
                {resendCount === 3 && 'Next resend: 3 minutes wait'}
                {resendCount >= 4 && 'Next resend: 5 minutes wait'}
              </Text>
            )}
          </View>
        </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 24,
    paddingTop: 20,
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 40,
    gap: 8,
  },
  backButtonText: {
    fontSize: 14,
    color: '#6B7280',
    fontWeight: '500',
  },
  contentSection: {
    flex: 1,
    alignItems: 'center',
  },
  iconContainer: {
    marginBottom: 20,
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
    color: '#000000',
    marginBottom: 12,
    letterSpacing: -0.5,
  },
  description: {
    fontSize: 14,
    color: '#6B7280',
    textAlign: 'center',
    marginBottom: 32,
    lineHeight: 20,
    paddingHorizontal: 20,
  },
  emailText: {
    fontWeight: '600',
    color: '#000000',
  },
  instructions: {
    fontSize: 13,
    color: '#6B7280',
    textAlign: 'center',
    marginBottom: 16,
    lineHeight: 19,
    paddingHorizontal: 20,
  },
  inputGroup: {
    width: '100%',
    marginBottom: 24,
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
    fontSize: 15,
    color: '#000000',
    fontWeight: '400',
  },
  inputDisabled: {
    backgroundColor: '#F3F4F6',
    color: '#6B7280',
  },
  inputError: {
    borderColor: '#EF4444',
    borderWidth: 2,
  },
  errorText: {
    fontSize: 12,
    color: '#EF4444',
    marginTop: 6,
    marginLeft: 4,
  },
  successContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 6,
    marginLeft: 4,
  },
  successText: {
    fontSize: 12,
    color: '#10B981',
    fontWeight: '500',
  },
  warningContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 10,
    paddingHorizontal: 16,
    backgroundColor: '#FEF3C7',
    borderRadius: 8,
    marginBottom: 20,
    marginHorizontal: 20,
    borderWidth: 1,
    borderColor: '#FCD34D',
  },
  warningText: {
    fontSize: 12,
    color: '#92400E',
    fontWeight: '500',
    flex: 1,
  },
  infoText: {
    fontSize: 12,
    color: '#6B7280',
    marginTop: 8,
    marginBottom: 12,
    fontStyle: 'italic',
  },
  primaryButton: {
    backgroundColor: '#000000',
    borderRadius: 12,
    paddingVertical: 16,
    paddingHorizontal: 24,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 8,
    marginBottom: 16,
    width: '100%',
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 3,
    elevation: 3,
  },
  primaryButtonText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#FFFFFF',
    letterSpacing: 0.3,
  },
  buttonDisabled: {
    opacity: 0.5,
  },
});

export default ForgotPasswordScreen;
