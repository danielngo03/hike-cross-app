import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  RefreshControl,
  ActivityIndicator,
  Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/Ionicons';
import { useSocialViewModel } from '../socialViewModel';
import { getCurrentUserId } from '../../../utils/authHelper';
import { useFocusEffect } from '@react-navigation/native';

const NotificationScreen = ({ navigation }) => {
  const { subscribeToNotificationsRealtime, markNotificationAsRead, removeNotification, loading } = useSocialViewModel();
  const [notifications, setNotifications] = useState([]);
  const [refreshing, setRefreshing] = useState(false);
  const currentUserId = getCurrentUserId();

  useFocusEffect(
    useCallback(() => {
      if (!currentUserId) {
        setNotifications([]);
        return;
      }

      let isMounted = true;

      const unsubscribe = subscribeToNotificationsRealtime(currentUserId, (data) => {
        if (isMounted) {
        setNotifications(data);
        setRefreshing(false);
        }
      });

      return () => {
        isMounted = false;
        unsubscribe();
      };
    }, [currentUserId, subscribeToNotificationsRealtime])
  );

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    // Realtime listener will automatically update when data changes
    // Just set refreshing to false after a short delay
    setTimeout(() => {
      setRefreshing(false);
    }, 500);
  }, []);

  const handleNotificationPress = async (notification) => {
    if (!notification.isRead) {
      setNotifications(prev =>
        prev.map(n => n.id === notification.id ? { ...n, isRead: true } : n)
      );
      
      try {
        await markNotificationAsRead(currentUserId, notification.id);
      } catch (error) {
        setNotifications(prev =>
          prev.map(n => n.id === notification.id ? { ...n, isRead: false } : n)
        );
        console.error('Failed to mark notification as read:', error);
      }
    }

    if (notification.type === 'follow' && notification.relatedId) {
      navigation.navigate('Profile', { userId: notification.relatedId });
    } else if ((notification.type === 'like' || notification.type === 'comment') && notification.relatedId) {
      navigation.navigate('HikeDetail', { hikeId: notification.relatedId });
    } else if (notification.type === 'hike_reminder' && notification.relatedId) {
      navigation.navigate('HikeSchedule', { scheduleId: notification.relatedId });
    }
  };

  const handleDeleteNotification = async (notificationId, event) => {
    event.stopPropagation();
    
    const prevNotifications = [...notifications];
    setNotifications(prev => prev.filter(n => n.id !== notificationId));
    
    try {
      await removeNotification(currentUserId, notificationId);
    } catch (error) {
      setNotifications(prevNotifications);
      console.error('Failed to delete notification:', error);
    }
  };

  const getNotificationIcon = (type) => {
    switch (type) {
      case 'follow':
        return 'person-add-outline';
      case 'like':
        return 'heart-outline';
      case 'comment':
        return 'chatbubble-outline';
      case 'hike_reminder':
        return 'time-outline';
      default:
        return 'notifications-outline';
    }
  };

  const formatTime = (timestamp) => {
    if (!timestamp) return '';
    
    const now = new Date();
    const time = timestamp instanceof Date ? timestamp : new Date(timestamp);
    const diffMs = now.getTime() - time.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays < 7) return `${diffDays}d ago`;
    
    return time.toLocaleDateString();
  };

  const renderNotificationItem = (notification) => {
    const isUnread = !notification.isRead;
    const actor = notification.actor;

    return (
      <TouchableOpacity
        key={notification.id}
        style={[styles.notificationItem, isUnread && styles.unreadNotification]}
        onPress={() => handleNotificationPress(notification)}
        activeOpacity={0.7}
      >
        <View style={styles.notificationContent}>
          <View style={styles.notificationLeft}>
            {actor?.photoUrl ? (
              <Image
                source={{ uri: actor.photoUrl }}
                style={styles.actorAvatar}
              />
            ) : (
              <View style={styles.actorAvatarPlaceholder}>
                <Icon name={getNotificationIcon(notification.type)} size={20} color="#9CA3AF" />
              </View>
            )}
            <View style={styles.notificationTextContainer}>
              <Text style={styles.notificationTitle} numberOfLines={1}>
                {notification.title}
              </Text>
              <Text style={styles.notificationBody} numberOfLines={2}>
                {notification.body}
              </Text>
              <Text style={styles.notificationTime}>
                {formatTime(notification.createdAt)}
              </Text>
            </View>
          </View>
          <TouchableOpacity
            style={styles.deleteButton}
            onPress={(e) => handleDeleteNotification(notification.id, e)}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <Icon name="close-outline" size={20} color="#9CA3AF" />
          </TouchableOpacity>
        </View>
        {isUnread && <View style={styles.unreadIndicator} />}
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.headerButton}>
          <Icon name="arrow-back" size={24} color="#000000" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Notifications</Text>
        <View style={styles.headerButton} />
      </View>

      {loading && !refreshing && notifications.length === 0 ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#000000" />
        </View>
      ) : notifications.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Icon name="notifications-off-outline" size={64} color="#D1D5DB" />
          <Text style={styles.emptyText}>No notifications</Text>
          <Text style={styles.emptySubtext}>You're all caught up!</Text>
        </View>
      ) : (
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
          }
        >
          {notifications.map(renderNotificationItem)}
        </ScrollView>
      )}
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
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  emptyText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#374151',
    marginTop: 16,
    letterSpacing: -0.3,
  },
  emptySubtext: {
    fontSize: 14,
    fontWeight: '400',
    color: '#6B7280',
    marginTop: 8,
    letterSpacing: -0.2,
  },
  notificationItem: {
    paddingHorizontal: 24,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
    position: 'relative',
  },
  unreadNotification: {
    backgroundColor: '#F9FAFB',
  },
  notificationContent: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },
  notificationLeft: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    flex: 1,
    gap: 12,
  },
  actorAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#F3F4F6',
  },
  actorAvatarPlaceholder: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#F3F4F6',
    justifyContent: 'center',
    alignItems: 'center',
  },
  notificationTextContainer: {
    flex: 1,
    gap: 4,
  },
  notificationTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#000000',
    letterSpacing: -0.3,
  },
  notificationBody: {
    fontSize: 14,
    fontWeight: '400',
    color: '#6B7280',
    letterSpacing: -0.2,
    lineHeight: 20,
  },
  notificationTime: {
    fontSize: 12,
    fontWeight: '400',
    color: '#9CA3AF',
    letterSpacing: -0.2,
    marginTop: 2,
  },
  deleteButton: {
    padding: 4,
    marginLeft: 8,
  },
  unreadIndicator: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 4,
    backgroundColor: '#000000',
  },
});

export default NotificationScreen;

