import NetInfo from '@react-native-community/netinfo';

let cachedIsConnected = true;
let unsubscribeNetInfo = null;
let listeners = [];

const ensureSubscription = () => {
  if (unsubscribeNetInfo) return;
  unsubscribeNetInfo = NetInfo.addEventListener(state => {
    const prev = cachedIsConnected;
    cachedIsConnected = !!state.isConnected;
    if (prev !== cachedIsConnected) {
      const current = cachedIsConnected;
      listeners.forEach(fn => {
        try {
          fn(current, prev);
        } catch {}
      });
    }
  });
};

export const isOnline = async () => {
  try {
    const state = await NetInfo.fetch();
    cachedIsConnected = !!state.isConnected;
    return cachedIsConnected;
  } catch {
    return cachedIsConnected;
  }
};

export const getIsOnline = () => {
  return cachedIsConnected;
};

export const subscribeToNetworkChanges = (callback) => {
  if (typeof callback !== 'function') {
    throw new Error('Callback must be a function');
  }
  ensureSubscription();
  listeners.push(callback);
  return () => {
    listeners = listeners.filter(fn => fn !== callback);
    if (listeners.length === 0 && unsubscribeNetInfo) {
      unsubscribeNetInfo();
      unsubscribeNetInfo = null;
    }
  };
};

export const cleanup = () => {
  listeners = [];
  if (unsubscribeNetInfo) {
    unsubscribeNetInfo();
    unsubscribeNetInfo = null;
  }
};
