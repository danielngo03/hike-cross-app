import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Switch,
  ScrollView,
  Alert,
  AppState
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/Ionicons';
import { useFocusEffect } from '@react-navigation/native';
import { signOut } from '../../../../utils/authHelper';
import { checkNotificationPermission, openNotificationSettings } from '../../../../utils/notificationHelper';

const SettingsScreen = ({ navigation }) => {
  const [notificationsEnabled, setNotificationsEnabled] = useState(false);

  const updateNotificationStatus = useCallback(async () => {
    const isEnabled = await checkNotificationPermission();
    setNotificationsEnabled(isEnabled);
  }, []);

  useEffect(() => {
    updateNotificationStatus();
  }, [updateNotificationStatus]);

  useFocusEffect(
    useCallback(() => {
      updateNotificationStatus();

      const subscription = AppState.addEventListener('change', (nextAppState) => {
        if (nextAppState === 'active') {
          updateNotificationStatus();
        }
      });

      return () => {
        subscription.remove();
      };
    }, [updateNotificationStatus])
  );

  const toggleNotifications = async () => {
    await openNotificationSettings();
  };

  const handleSignOut = async () => {
    try {
      await signOut();
    } catch (error) {}
  };

  const handleDeleteAccount = () => {
    Alert.alert(
      'Delete account',
      'This action cannot be undone. All your data will be permanently deleted. Are you sure you want to continue?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete account',
          style: 'destructive',
          onPress: () => {
            Alert.alert('This feature will be implemented soon');
          }
        }
      ]
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.headerButton}>
          <Icon name="arrow-back" size={24} color="#000000" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Settings</Text>
        <View style={styles.headerButton} />
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>General</Text>

          <View style={styles.settingRow}>
            <View style={styles.settingInfo}>
              <Icon name="notifications-outline" size={22} color="#000000" />
              <Text style={styles.settingLabel}>Notifications</Text>
            </View>
            <Switch
              value={notificationsEnabled}
              onValueChange={toggleNotifications}
              trackColor={{ false: '#E5E7EB', true: '#000000' }}
              thumbColor="#FFFFFF"
            />
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Account</Text>

          <TouchableOpacity
            style={styles.menuItem}
            onPress={() => navigation.navigate('ChangePassword')}
          >
            <View style={styles.menuItemLeft}>
              <Icon name="key-outline" size={22} color="#000000" />
              <Text style={styles.menuItemLabel}>Change password</Text>
            </View>
            <Icon name="chevron-forward" size={20} color="#9CA3AF" />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.menuItem}
            onPress={() => navigation.navigate('Devices')}
          >
            <View style={styles.menuItemLeft}>
              <Icon name="phone-portrait-outline" size={22} color="#000000" />
              <Text style={styles.menuItemLabel}>Logged in devices</Text>
            </View>
            <Icon name="chevron-forward" size={20} color="#9CA3AF" />
          </TouchableOpacity>
          
          <TouchableOpacity
            style={styles.menuItem}
            onPress={() => navigation.navigate('DataSync')}
          >
            <View style={styles.menuItemLeft}>
              <Icon name="sync-outline" size={22} color="#000000" />
              <Text style={styles.menuItemLabel}>Data sync</Text>
            </View>
            <Icon name="chevron-forward" size={20} color="#9CA3AF" />
          </TouchableOpacity>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Danger Zone</Text>

          <TouchableOpacity
            style={styles.actionItem}
            onPress={handleSignOut}
            activeOpacity={0.6}
          >
            <View style={styles.actionItemLeft}>
              <View style={styles.actionIconContainer}>
                <Icon name="log-out-outline" size={20} color="#000000" />
              </View>
              <View>
                <Text style={styles.actionItemLabel}>Sign out</Text>
                <Text style={styles.actionItemDescription}>Sign out from your account</Text>
              </View>
            </View>
            <Icon name="chevron-forward" size={20} color="#9CA3AF" />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.actionItem}
            onPress={handleDeleteAccount}
            activeOpacity={0.6}
          >
            <View style={styles.actionItemLeft}>
              <View style={[styles.actionIconContainer, styles.dangerIconContainer]}>
                <Icon name="trash-outline" size={20} color="#EF4444" />
              </View>
              <View>
                <Text style={[styles.actionItemLabel, styles.dangerText]}>Delete account</Text>
                <Text style={styles.actionItemDescription}>Permanently delete your account</Text>
              </View>
            </View>
            <Icon name="chevron-forward" size={20} color="#9CA3AF" />
          </TouchableOpacity>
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
  sectionTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#000',
    letterSpacing: -0.2,
    marginBottom: 16,
    textTransform: 'uppercase',
  },
  settingRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  settingInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  settingLabel: {
    fontSize: 16,
    fontWeight: '400',
    color: '#333',
    letterSpacing: -0.3,
  },
  menuItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  menuItemLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  menuItemLabel: {
    fontSize: 16,
    fontWeight: '400',
    color: '#333',
    letterSpacing: -0.3,
  },
  actionItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  actionItemLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    flex: 1,
  },
  actionIconContainer: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: '#F9FAFB',
    justifyContent: 'center',
    alignItems: 'center',
  },
  dangerIconContainer: {
    backgroundColor: '#FEF2F2',
  },
  actionItemLabel: {
    fontSize: 16,
    fontWeight: '500',
    color: '#333',
    letterSpacing: -0.3,
  },
  dangerText: {
    color: '#EF4444',
  },
  actionItemDescription: {
    fontSize: 13,
    fontWeight: '400',
    color: '#6B7280',
    letterSpacing: -0.2,
    marginTop: 2,
  },
});

export default SettingsScreen;
