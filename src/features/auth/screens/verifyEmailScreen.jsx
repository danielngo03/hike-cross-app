import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Icon from 'react-native-vector-icons/Ionicons';
import { useAuthViewModel } from '../authViewModel';
import { getCurrentUser, sendEmailVerification, signOut } from '../../../utils/authHelper';

const VerifyEmailScreen = ({ route }) => {
  const [loading, setLoading] = useState(false);
  const [countdown, setCountdown] = useState(0);
  const [resendCount, setResendCount] = useState(0);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [savedEmail, setSavedEmail] = useState(null);

  const { email: routeEmail, fromLogin } = route.params || {};
  const { updateEmailVerificationStatus } = useAuthViewModel();

  const displayEmail = routeEmail;
  const isUnverifiedUser = fromLogin === true;

  useEffect(() => {
    if (routeEmail) {
      setSavedEmail(routeEmail);
    }
  }, [routeEmail]);

  useEffect(() => {
    if (!routeEmail || isSigningOut) return;

    const sendInitialEmail = async () => {
      try {
        const currentUser = getCurrentUser();

        if (currentUser && currentUser.email === routeEmail) {
          await sendEmailVerification();
          setSuccessMessage('Verification email sent! Please check your inbox.');
        }
      } catch (error) {
        setErrorMessage('Failed to send verification email. Please try again.');
      }
    };

    sendInitialEmail();
  }, [routeEmail, isSigningOut]);

  useEffect(() => {
    if (!routeEmail || isSigningOut) return;

    let syncInterval;
    let syncCount = 0;
    const MAX_SYNCS = 60;

    const performSync = async () => {
      if (syncCount >= MAX_SYNCS) {
        if (syncInterval) clearInterval(syncInterval);
        setErrorMessage('Verification timeout. Please try resending the email.');
        return;
      }

      syncCount++;

      try {
        const result = await updateEmailVerificationStatus();

        if (result.alreadyVerified) {
          if (syncInterval) clearInterval(syncInterval);
          setSuccessMessage('Email verified! Setting up your profile...');
          return;
        }
        if (result.verified && !result.alreadyVerified) {
          if (syncInterval) clearInterval(syncInterval);
          setSuccessMessage('Email verified! Setting up your profile...');
        }
      } catch (error) {
        if (error.code === 'auth/too-many-requests') {
          if (syncInterval) clearInterval(syncInterval);
          setErrorMessage('Too many requests. Please wait a few minutes.');
        }
      }
    };

    const initialTimeout = setTimeout(() => {
      performSync();
    }, 3000);

    syncInterval = setInterval(performSync, 5000);

    return () => {
      clearTimeout(initialTimeout);
      if (syncInterval) clearInterval(syncInterval);
    };
  }, [routeEmail, updateEmailVerificationStatus, isSigningOut]);

  useEffect(() => {
    let timer;
    if (countdown > 0) {
      timer = setTimeout(() => setCountdown(countdown - 1), 1000);
    }
    return () => clearTimeout(timer);
  }, [countdown]);

  const handleResendEmail = async () => {
    if (countdown > 0 || loading) return;

    if (!routeEmail) {
      return;
    }

    if (resendCount >= 5) {
      setErrorMessage('Too many attempts. Please wait 5 minutes before trying again.');
      return;
    }

    setLoading(true);
    setErrorMessage('');
    setSuccessMessage('');

    try {
      const currentUser = getCurrentUser();

      if (!currentUser || currentUser.email !== routeEmail) {
        return;
      }

      if (currentUser.emailVerified) {
        setSuccessMessage('Email already verified! Redirecting...');
        return;
      }

      await sendEmailVerification();

      const newResendCount = resendCount + 1;
      setResendCount(newResendCount);

      let waitTime;
      if (newResendCount === 1) waitTime = 60;
      else if (newResendCount === 2) waitTime = 90;
      else if (newResendCount === 3) waitTime = 120;
      else if (newResendCount === 4) waitTime = 180;
      else waitTime = 300;

      setCountdown(waitTime);
      setSuccessMessage(`Verification email sent! Wait ${Math.floor(waitTime / 60)}min before next resend.`);
    } catch (err) {
      if (err.code === 'auth/too-many-requests') {
        setErrorMessage('Too many requests. Please wait before trying again.');
      } else if (err.code === 'auth/network-request-failed') {
        setErrorMessage('Network error. Check your connection.');
      } else {
        setErrorMessage('Failed to send email. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleBack = async () => {
    setIsSigningOut(true);
    try {
      const emailToSave = savedEmail || routeEmail;
      if (emailToSave) {
        await AsyncStorage.setItem('lastEnteredEmail', emailToSave);
      }
      await new Promise(resolve => setTimeout(resolve, 100));
      await signOut();
    } catch (error) {
      await signOut();
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.container}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={handleBack}
        >
          <Icon name="arrow-back" size={20} color="#6B7280" />
          <Text style={styles.backButtonText}>Back</Text>
        </TouchableOpacity>
        <View style={styles.contentSection}>
          <View style={styles.iconContainer}>
            <Icon name="mail-outline" size={80} color="#000000" />
          </View>
          <Text style={styles.title}>Verify Your Email</Text>
          <Text style={styles.description}>
            We've sent a verification email to{'\n'}
            <Text style={styles.emailText}>{displayEmail}</Text>
          </Text>
          <Text style={styles.instructions}>
            Please check your inbox and click the verification link.{'\n'}
            We'll automatically detect when you verify.
          </Text>
          {errorMessage ? (
            <View style={styles.errorContainer}>
              <Icon name="alert-circle" size={16} color="#EF4444" />
              <Text style={styles.errorText}>{errorMessage}</Text>
            </View>
          ) : null}
          {successMessage ? (
            <View style={styles.successContainer}>
              <Icon name="checkmark-circle" size={16} color="#10B981" />
              <Text style={styles.successText}>{successMessage}</Text>
            </View>
          ) : null}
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
              (loading || countdown > 0) && styles.buttonDisabled,
            ]}
            onPress={handleResendEmail}
            disabled={loading || countdown > 0}
            activeOpacity={0.9}
          >
            {loading ? (
              <ActivityIndicator color="#FFFFFF" size="small" />
            ) : (
              <>
                <Icon name="refresh-outline" size={20} color="#FFFFFF" />
                <Text style={styles.primaryButtonText}>
                  {countdown > 0
                    ? `Wait ${Math.floor(countdown / 60)}:${(countdown % 60)
                        .toString()
                        .padStart(2, '0')}`
                    : resendCount > 0
                    ? `Resend Email (${resendCount} sent)`
                    : 'Resend Email'}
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
          {isUnverifiedUser && (
            <View style={styles.autoRedirectContainer}>
              <Icon name="information-circle-outline" size={20} color="#6B7280" />
              <Text style={styles.autoRedirectText}>
                After clicking the verification link, you'll be automatically redirected to the app.
              </Text>
            </View>
          )}
        </View>
      </View>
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
    marginBottom: 24,
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    color: '#000000',
    marginBottom: 16,
    letterSpacing: -0.5,
  },
  description: {
    fontSize: 15,
    color: '#6B7280',
    textAlign: 'center',
    marginBottom: 12,
    lineHeight: 22,
  },
  emailText: {
    fontWeight: '600',
    color: '#000000',
  },
  instructions: {
    fontSize: 14,
    color: '#6B7280',
    textAlign: 'center',
    marginBottom: 16,
    lineHeight: 20,
    paddingHorizontal: 20,
  },
  errorContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 10,
    paddingHorizontal: 16,
    backgroundColor: '#FEE2E2',
    borderRadius: 8,
    marginBottom: 20,
    marginHorizontal: 20,
    borderWidth: 1,
    borderColor: '#FCA5A5',
  },
  errorText: {
    fontSize: 12,
    color: '#991B1B',
    fontWeight: '500',
    flex: 1,
  },
  successContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 10,
    paddingHorizontal: 16,
    backgroundColor: '#D1FAE5',
    borderRadius: 8,
    marginBottom: 20,
    marginHorizontal: 20,
    borderWidth: 1,
    borderColor: '#6EE7B7',
  },
  successText: {
    fontSize: 12,
    color: '#065F46',
    fontWeight: '500',
    flex: 1,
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
  autoRedirectContainer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    paddingVertical: 16,
    paddingHorizontal: 20,
    backgroundColor: '#F3F4F6',
    borderRadius: 12,
    marginTop: 24,
    marginHorizontal: 20,
  },
  autoRedirectText: {
    flex: 1,
    fontSize: 13,
    color: '#6B7280',
    lineHeight: 20,
  },
});

export default VerifyEmailScreen;
