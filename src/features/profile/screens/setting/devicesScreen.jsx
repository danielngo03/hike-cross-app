import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Alert,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/Ionicons';
import { useNavigation } from '@react-navigation/native';
import { useProfileViewModel } from '../../profileViewModel';
import { getCurrentUserId } from '../../../../utils/authHelper';

const DevicesScreen = () => {
  const navigation = useNavigation();
  const { fetchUserDevices, removeUserDevice, removeAllOtherDevices, loading } = useProfileViewModel();
  const [devices, setDevices] = useState([]);
  const [currentDeviceId, setCurrentDeviceId] = useState(null);

  useEffect(() => {
    loadDevices();
  }, []);

  const getCurrentDevicePlatform = () => {
    return Platform.OS === 'ios' ? 'iOS' : 'Android';
  };

  const getCurrentDeviceId = async () => {
    const userId = getCurrentUserId();
    if (!userId) return null;
    const { getDeviceId } = require('../../../../utils/deviceHelper');
    return await getDeviceId(userId);
  };

  const loadDevices = async () => {
    try {
      const userId = getCurrentUserId();
      if (!userId) {
        setDevices([]);
        return;
      }
      const userDevices = await fetchUserDevices(userId);
      
      const currentDeviceIdFromHelper = await getCurrentDeviceId();
      let resolvedCurrentDeviceId = currentDeviceIdFromHelper;
      
      if (!resolvedCurrentDeviceId) {
        const currentPlatform = getCurrentDevicePlatform();
        const currentDevice = userDevices.find(
          device => device.platform === currentPlatform
        );
        if (currentDevice) {
          resolvedCurrentDeviceId = currentDevice.id;
        }
      }
      
      setCurrentDeviceId(resolvedCurrentDeviceId);
      
      const sortedDevices = [...userDevices].sort((a, b) => {
        if (a.id === resolvedCurrentDeviceId) return -1;
        if (b.id === resolvedCurrentDeviceId) return 1;
        return 0;
      });
      
      setDevices(sortedDevices);
    } catch (error) {
      console.error('Failed to load devices:', error);
      Alert.alert('Error', 'Failed to load devices');
    }
  };

  const handleLogoutDevice = (device) => {
    if (device.id === currentDeviceId) {
      Alert.alert('Cannot logout', 'You cannot logout from your current device');
      return;
    }

    Alert.alert(
      'Logout device',
      `Are you sure you want to logout from "${device.deviceName || 'This device'}"? This will sign you out on that device.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Logout',
          style: 'destructive',
          onPress: async () => {
            try {
              const userId = getCurrentUserId();
              if (!userId) return;
              await removeUserDevice(userId, device.id);
              await loadDevices();
            } catch (error) {
              Alert.alert('Error', error.message || 'Failed to logout device');
            }
          },
        },
      ]
    );
  };

  const handleLogoutAllDevices = () => {
    const otherDevicesCount = devices.filter(d => d.id !== currentDeviceId).length;
    
    if (otherDevicesCount === 0) {
      Alert.alert('No other devices', 'There are no other devices to logout');
      return;
    }

    Alert.alert(
      'Logout all other devices',
      `Are you sure you want to logout from ${otherDevicesCount} other device${otherDevicesCount > 1 ? 's' : ''}? This will sign you out on those devices.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Logout all',
          style: 'destructive',
          onPress: async () => {
            try {
              const userId = getCurrentUserId();
              if (!userId || !currentDeviceId) return;
              await removeAllOtherDevices(userId, currentDeviceId);
              await loadDevices();
            } catch (error) {
              Alert.alert('Error', error.message || 'Failed to logout devices');
            }
          },
        },
      ]
    );
  };

  const formatDate = (timestamp) => {
    if (!timestamp) return 'Unknown';
    try {
      const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
      if (isNaN(date.getTime())) return 'Unknown';
      
      const now = new Date();
      const diffMs = now - date;
      const diffMins = Math.floor(diffMs / 60000);
      const diffHours = Math.floor(diffMs / 3600000);
      const diffDays = Math.floor(diffMs / 86400000);

      if (diffMins < 1) return 'Just now';
      if (diffMins < 60) return `${diffMins} min ago`;
      if (diffHours < 24) return `${diffHours} hour${diffHours > 1 ? 's' : ''} ago`;
      if (diffDays < 7) return `${diffDays} day${diffDays > 1 ? 's' : ''} ago`;
      
      return date.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: date.getFullYear() !== now.getFullYear() ? 'numeric' : undefined,
      });
    } catch (error) {
      return 'Unknown';
    }
  };

  const getPlatformIcon = (platform) => {
    if (!platform) return 'phone-portrait-outline';
    const lower = platform.toLowerCase();
    if (lower.includes('ios')) return 'logo-apple';
    if (lower.includes('android')) return 'logo-android';
    return 'phone-portrait-outline';
  };

  const getPlatformColor = (platform) => {
    if (!platform) return '#6B7280';
    const lower = platform.toLowerCase();
    if (lower.includes('ios')) return '#000000';
    if (lower.includes('android')) return '#10B981';
    return '#6B7280';
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.headerButton}>
            <Icon name="arrow-back" size={24} color="#000000" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Logged in devices</Text>
          <View style={styles.headerButton} />
        </View>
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
          <Icon name="arrow-back" size={24} color="#000000" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Logged in devices</Text>
        <View style={styles.headerButton} />
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {devices.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Icon name="phone-portrait-outline" size={60} color="#D1D5DB" />
            <Text style={styles.emptyText}>No devices found</Text>
            <Text style={styles.emptySubtext}>Devices you log in from will appear here</Text>
          </View>
        ) : (
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Active devices</Text>
              {devices.filter(d => d.id !== currentDeviceId).length >= 2 && (
                <TouchableOpacity
                  style={styles.logoutAllButton}
                  onPress={handleLogoutAllDevices}
                >
                  <Text style={styles.logoutAllButtonText}>Logout all</Text>
                </TouchableOpacity>
              )}
            </View>
            {devices.map((device, index) => {
              const isCurrentDevice = device.id === currentDeviceId;
              return (
                <View key={device.id || index} style={styles.deviceCard}>
                  <View style={styles.deviceHeader}>
                    <View style={styles.deviceInfo}>
                      <View
                        style={[
                          styles.deviceIconContainer,
                          { backgroundColor: getPlatformColor(device.platform) + '15' },
                        ]}
                      >
                        <Icon
                          name={getPlatformIcon(device.platform)}
                          size={24}
                          color={getPlatformColor(device.platform)}
                        />
                      </View>
                      <View style={styles.deviceDetails}>
                        <View style={styles.deviceNameRow}>
                          <Text style={styles.deviceName} numberOfLines={1}>
                            {device.deviceName || 'Unknown Device'}
                          </Text>
                          {isCurrentDevice && (
                            <View style={styles.currentBadge}>
                              <Text style={styles.currentBadgeText}>This device</Text>
                            </View>
                          )}
                        </View>
                        <Text style={styles.devicePlatform} numberOfLines={1}>
                          {device.platform || 'Unknown'}
                        </Text>
                        {device.location && (
                          <Text style={styles.deviceLocation} numberOfLines={1}>
                            {device.location}
                          </Text>
                        )}
                        <Text style={styles.deviceLastActive}>
                          Last active: {formatDate(device.lastActive)}
                        </Text>
                      </View>
                    </View>
                    {!isCurrentDevice && (
                      <TouchableOpacity
                        style={styles.logoutButton}
                        onPress={() => handleLogoutDevice(device)}
                        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                      >
                        <Text style={styles.logoutButtonText}>Logout</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                </View>
              );
            })}
          </View>
        )}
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
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 40,
  },
  section: {
    paddingHorizontal: 24,
    paddingTop: 32,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#000',
    letterSpacing: -0.2,
    textTransform: 'uppercase',
  },
  logoutAllButton: {
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  logoutAllButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#EF4444',
    letterSpacing: -0.2,
  },
  deviceCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    padding: 16,
    marginBottom: 12,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  deviceHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },
  deviceInfo: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    flex: 1,
    gap: 12,
  },
  deviceIconContainer: {
    width: 48,
    height: 48,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  deviceDetails: {
    flex: 1,
    gap: 4,
  },
  deviceNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 2,
  },
  deviceName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#111827',
    letterSpacing: -0.3,
    flex: 1,
  },
  currentBadge: {
    backgroundColor: '#10B981',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
  },
  currentBadgeText: {
    fontSize: 10,
    fontWeight: '600',
    color: '#FFFFFF',
    letterSpacing: -0.1,
  },
  devicePlatform: {
    fontSize: 13,
    fontWeight: '400',
    color: '#6B7280',
    letterSpacing: -0.2,
  },
  deviceLocation: {
    fontSize: 12,
    fontWeight: '400',
    color: '#9CA3AF',
    letterSpacing: -0.1,
    marginTop: 2,
  },
  deviceLastActive: {
    fontSize: 12,
    fontWeight: '400',
    color: '#9CA3AF',
    letterSpacing: -0.1,
    marginTop: 4,
  },
  logoutButton: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    justifyContent: 'center',
    alignItems: 'center',
  },
  logoutButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#EF4444',
    letterSpacing: -0.2,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 80,
    paddingHorizontal: 24,
    gap: 12,
  },
  emptyText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#111827',
    letterSpacing: -0.3,
  },
  emptySubtext: {
    fontSize: 14,
    fontWeight: '400',
    color: '#6B7280',
    textAlign: 'center',
    letterSpacing: -0.2,
  },
  infoBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#F9FAFB',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 12,
    padding: 16,
    marginHorizontal: 24,
    marginTop: 24,
    gap: 12,
  },
  infoText: {
    flex: 1,
    fontSize: 13,
    color: '#6B7280',
    lineHeight: 18,
    fontWeight: '400',
    letterSpacing: -0.2,
  },
});

export default DevicesScreen;

