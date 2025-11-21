import 'react-native-gesture-handler';
import React, { useState, useEffect, useRef, createContext } from 'react';
import { StatusBar, AppState } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import SplashScreen from 'react-native-splash-screen';
import Toast from 'react-native-toast-message';

import { watchAuthState, getCompleteAuthState, getCurrentUser, getCurrentUserId, signOut } from './src/utils/authHelper';
import { initializeNotifications, requestNotificationPermission } from './src/utils/notificationHelper';
import { requestLocationPermission, getCurrentLocation } from './src/shared/components/requestLocation';
import { saveDeviceInfoIfChanged, updateDeviceLastActive, updateDeviceLocation, getLocationString, checkDeviceExists } from './src/utils/deviceHelper';
import { performSync, startAutoSync, stopAutoSync } from './src/data/async/syncService';
import { syncCurrentUserFromRemote } from './src/data/async/userAsyncRepository';
import { isOnline, subscribeToNetworkChanges } from './src/utils/networkHelper';
import { setFirestoreNetwork } from './src/config/firebaseConfig';

import AuthNavigator from './src/navigation/authNavigator';
import VerifyEmailScreen from './src/features/auth/screens/verifyEmailScreen';
import CompleteProfileScreen from './src/features/profile/screens/account/completeProfileScreen';
import Layout from './src/shared/layouts/layout';
import NetworkError from './src/shared/components/networkError';

const AUTH_STATE_KEY = '@auth_state_cache';

export const LocationContext = createContext({
  currentLocation: null,
  hasLocationPermission: false,
  refreshLocation: () => {},
});

export const NetworkToastContext = createContext({
  suppressNetworkToast: false,
  setSuppressNetworkToast: () => {},
});

const App = () => {
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [isEmailVerified, setIsEmailVerified] = useState(false);
  const [profileComplete, setProfileComplete] = useState(false);
  const [isReady, setIsReady] = useState(false);
  const [currentLocation, setCurrentLocation] = useState(null);
  const [hasLocationPermission, setHasLocationPermission] = useState(false);
  const [suppressNetworkToast, setSuppressNetworkToast] = useState(false);
  const pollIntervalRef = useRef(null);

  useEffect(() => {
    let isMounted = true;

    const updateAuthState = async () => {
      try {
        const authState = await getCompleteAuthState();
        if (isMounted) {
          setIsLoggedIn(authState.isLoggedIn);
          setIsEmailVerified(authState.isEmailVerified);
          setProfileComplete(authState.profileComplete);
          await AsyncStorage.setItem(AUTH_STATE_KEY, JSON.stringify(authState));
        }
      } catch (error) {
        // Silent fail
      }
    };

    const requestNotificationOnStartup = async () => {
      try {
        await requestNotificationPermission();
      } catch (error) {
        // Silent fail
      }
    };

    const initializeLocation = async () => {
      try {
        const hasPermission = await requestLocationPermission();
        if (isMounted) {
          setHasLocationPermission(hasPermission);
          if (hasPermission) {
            const location = await getCurrentLocation();
            setCurrentLocation(location);
          }
        }
      } catch (error) {
        // Silent fail
      }
    };

    const initializeApp = async () => {
      try {
        const cachedState = await AsyncStorage.getItem(AUTH_STATE_KEY);
        if (cachedState && isMounted) {
          const parsed = JSON.parse(cachedState);
          setIsLoggedIn(parsed.isLoggedIn);
          setIsEmailVerified(parsed.isEmailVerified);
          setProfileComplete(parsed.profileComplete);
        }
      } catch (error) {
        // ignore cache errors
      } finally {
        if (isMounted) {
          setIsReady(true);
          setTimeout(() => SplashScreen.hide(), 200);
        }
      }

      updateAuthState().catch(() => {});
      await requestNotificationOnStartup();
      initializeLocation();
      
      const online = await isOnline().catch(() => false);
      setFirestoreNetwork(online).catch(() => {});

      if (isMounted && isLoggedIn && online) {
        const userId = getCurrentUserId();
        if (userId) {
          syncCurrentUserFromRemote(userId).catch(() => {});
          getCurrentLocation()
            .then(loc => saveDeviceInfoIfChanged(userId, {
              latitude: loc?.latitude,
              longitude: loc?.longitude,
            }))
            .catch(() => {});
          if (isEmailVerified && profileComplete) {
            performSync().catch(() => {});
            initializeNotifications().catch(() => {});
          }
        }
      }

      subscribeToNetworkChanges((connected) => {
        setFirestoreNetwork(connected).catch(() => {});
      });
    };

    initializeApp();

    const unsubscribe = watchAuthState(async () => {
      if (isMounted) {
        await updateAuthState();
      }
    });

    pollIntervalRef.current = setInterval(async () => {
      if (isMounted && isLoggedIn && (!isEmailVerified || !profileComplete)) {
        await updateAuthState().catch(() => {});
      }
      if (isMounted && isLoggedIn && isEmailVerified && profileComplete) {
        const online = await isOnline().catch(() => false);
        if (!online) {
          return;
        }
        const userId = getCurrentUserId();
        if (userId) {
          const deviceExists = await checkDeviceExists(userId).catch(() => true);
          if (!deviceExists) {
            await signOut().catch(() => {});
            if (isMounted) {
              await updateAuthState().catch(() => {});
            }
            return;
          }
          await updateDeviceLastActive(userId).catch(() => {});
        }
      }
    }, 5000);

    const appStateSubscription = AppState.addEventListener('change', async (nextAppState) => {
      if (nextAppState === 'active' && isMounted && isLoggedIn && isEmailVerified && profileComplete) {
        const online = await isOnline().catch(() => false);
        if (!online) return;
        const userId = getCurrentUserId();
        if (userId) {
          const deviceExists = await checkDeviceExists(userId).catch(() => true);
          if (!deviceExists) {
            await signOut().catch(() => {});
            if (isMounted) {
              await updateAuthState().catch(() => {});
            }
          } else {
            await performSync().catch(() => {});
          }
        }
      }
    });

    return () => {
      isMounted = false;
      if (unsubscribe) {
        unsubscribe();
      }
      if (pollIntervalRef.current) {
        clearInterval(pollIntervalRef.current);
      }
      if (appStateSubscription) {
        appStateSubscription.remove();
      }
    };
  }, [isLoggedIn, isEmailVerified, profileComplete]);

  useEffect(() => {
    if (isLoggedIn && isEmailVerified && profileComplete) {
      performSync().catch(() => {});
      startAutoSync();
      initializeNotifications().catch(() => {});
      return () => {
        stopAutoSync();
      };
    } else {
      stopAutoSync();
    }
    return undefined;
  }, [isLoggedIn, isEmailVerified, profileComplete]);

  if (!isReady) {
    return null;
  }

  const renderScreen = () => {
    if (!isLoggedIn) {
      return <AuthNavigator key="auth" />;
    }
    if (!isEmailVerified) {
      const userEmail = getCurrentUser()?.email;
      return <VerifyEmailScreen key="verify" route={{ params: { email: userEmail, fromLogin: true } }} />;
    }
    if (!profileComplete) {
      return <CompleteProfileScreen key="complete" />;
    }
    return <Layout key="main" />;
  };

  const refreshLocation = async () => {
    try {
      if (hasLocationPermission) {
        const location = await getCurrentLocation();
        setCurrentLocation(location);
        
        if (isLoggedIn && isEmailVerified && profileComplete && location) {
          const userId = getCurrentUserId();
          if (userId) {
            const locationString = await getLocationString(location.latitude, location.longitude).catch(() => '');
            if (locationString) {
              await updateDeviceLocation(userId, locationString).catch(() => {});
            }
          }
        }
      }
    } catch (error) {}
  };

  const locationContextValue = {
    currentLocation,
    hasLocationPermission,
    refreshLocation,
  };

  return (
    <SafeAreaProvider>
      <StatusBar
        barStyle="dark-content"
        backgroundColor="transparent"
        translucent={true}
      />
      <NetworkToastContext.Provider value={{ suppressNetworkToast, setSuppressNetworkToast }}>
        <LocationContext.Provider value={locationContextValue}>
          <NavigationContainer>
            {renderScreen()}
          </NavigationContainer>
        </LocationContext.Provider>
        <NetworkError />
        <Toast />
      </NetworkToastContext.Provider>
    </SafeAreaProvider>
  );
};

export default App;
