import React, { useEffect, useRef, useContext, useLayoutEffect } from 'react';
import Toast from 'react-native-toast-message';
import { isOnline, subscribeToNetworkChanges } from '../../utils/networkHelper';
import { NetworkToastContext } from '../../../App';

const OFFLINE_TOAST_ID = 'offline-toast';

const showOfflineToast = () => {
  Toast.show({
    type: 'error',
    text1: 'No internet connection',
    text2: 'Some features may be unavailable until you are back online.',
    autoHide: false,
    visibilityTime: 0,
    position: 'top',
    topOffset: 50,
  });
};

const hideOfflineToast = () => {
  Toast.hide();
};

const NetworkError = () => {
  const mountedRef = useRef(false);
  const suppressRef = useRef(false);
  const { suppressNetworkToast } = useContext(NetworkToastContext);

  useLayoutEffect(() => {
    suppressRef.current = suppressNetworkToast;
    if (suppressNetworkToast) {
      hideOfflineToast();
    }
  }, [suppressNetworkToast]);

  useEffect(() => {
    mountedRef.current = true;

    const bootstrap = async () => {
      const online = await isOnline().catch(() => true);
      if (!online && mountedRef.current && !suppressRef.current) {
        showOfflineToast();
      }
    };
    bootstrap();

    const unsubscribe = subscribeToNetworkChanges((connected) => {
      if (!mountedRef.current) return;
      if (connected) {
        hideOfflineToast();
      } else {
        if (!suppressRef.current) {
          showOfflineToast();
        }
      }
    });

    return () => {
      mountedRef.current = false;
      unsubscribe && unsubscribe();
      hideOfflineToast();
    };
  }, []);

  useEffect(() => {
    if (!suppressNetworkToast && suppressRef.current) {
      isOnline()
        .then((online) => {
          if (!online && mountedRef.current && !suppressRef.current) {
            showOfflineToast();
          }
        })
        .catch(() => {});
    }
  }, [suppressNetworkToast]);

  return null;
};

export default NetworkError;
