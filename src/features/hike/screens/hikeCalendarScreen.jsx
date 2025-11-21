import React, { useState, useEffect, useContext, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Modal,
  Alert,
  DeviceEventEmitter,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/Ionicons';
import DateTimePicker from '@react-native-community/datetimepicker';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { useHikeViewModel } from '../hikeViewModel';
import { getCurrentUserId } from '../../../utils/authHelper';
import { NetworkToastContext } from '../../../../App';
import Toast from 'react-native-toast-message';

const HikeCalendarScreen = () => {
  const navigation = useNavigation();
  const { setSuppressNetworkToast } = useContext(NetworkToastContext);
  const [activeTab, setActiveTab] = useState('scheduled');
  const [schedules, setSchedules] = useState([]);
  const [counts, setCounts] = useState({ scheduled: 0, completed: 0, cancelled: 0 });
  const [loading, setLoading] = useState(true);
  const [editingSchedule, setEditingSchedule] = useState(null);
  const [showEditModal, setShowEditModal] = useState(false);

  const { fetchUserSchedules, updateSchedule, deleteSchedule } = useHikeViewModel();

  useFocusEffect(
    useCallback(() => {
      setSuppressNetworkToast(true);
      return () => {
        setSuppressNetworkToast(false);
      };
    }, [setSuppressNetworkToast])
  );

  const loadSchedules = React.useCallback(async () => {
    setLoading(true);
    try {
      const userId = getCurrentUserId();
      if (!userId) {
        setCounts({ scheduled: 0, completed: 0, cancelled: 0 });
        setSchedules([]);
        return;
      }
      const all = await fetchUserSchedules(userId);

      const scheduled = all.filter(s => s.status === 'scheduled');
      const completed = all.filter(s => s.status === 'completed');
      const cancelled = all.filter(s => s.status === 'cancelled');

      setCounts({ scheduled: scheduled.length, completed: completed.length, cancelled: cancelled.length });

      const toDateValue = (value) => {
        if (!value) return null;
        if (value.toDate) return value.toDate();
        const parsed = new Date(value);
        return Number.isNaN(parsed.getTime()) ? null : parsed;
      };

      const sortByDate = (list, ascending = true) => {
        return [...list].sort((a, b) => {
          const dateA = toDateValue(a.scheduledDate);
          const dateB = toDateValue(b.scheduledDate);

          if (!dateA && !dateB) return 0;
          if (!dateA) return 1;
          if (!dateB) return -1;

          return ascending ? dateA.getTime() - dateB.getTime() : dateB.getTime() - dateA.getTime();
        });
      };

      const data =
        activeTab === 'scheduled'
          ? sortByDate(scheduled, true)
          : activeTab === 'completed'
            ? sortByDate(completed, false)
            : sortByDate(cancelled, false);
      setSchedules(data);
    } catch (error) {
    } finally {
      setLoading(false);
    }
  }, [activeTab]);

  useFocusEffect(
    React.useCallback(() => {
      loadSchedules();
    }, [loadSchedules])
  );

  useEffect(() => {
    const subscriptions = [
      DeviceEventEmitter.addListener('SCHEDULE_CREATED', loadSchedules),
      DeviceEventEmitter.addListener('SCHEDULE_UPDATED', loadSchedules),
      DeviceEventEmitter.addListener('SCHEDULE_DELETED', loadSchedules),
    ];

    return () => {
      subscriptions.forEach(sub => sub.remove());
    };
  }, [loadSchedules]);

  const handleDelete = (scheduleId) => {
    Alert.alert(
      'Delete Schedule',
      'Are you sure you want to delete this schedule?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteSchedule(scheduleId);
              DeviceEventEmitter.emit('SCHEDULE_DELETED');
              loadSchedules();
            } catch (error) {
              Alert.alert('Error', 'Failed to delete schedule');
            }
          },
        },
      ]
    );
  };

  const handleEdit = (schedule) => {
    setEditingSchedule(schedule);
    setShowEditModal(true);
  };

  const handleCancelSchedule = (scheduleId) => {
    Alert.alert(
      'Cancel Schedule',
      'Are you sure you want to cancel this schedule?',
      [
        { text: 'No', style: 'cancel' },
        {
          text: 'Yes',
          style: 'destructive',
          onPress: async () => {
            try {
              await updateSchedule(scheduleId, { status: 'cancelled' });
              DeviceEventEmitter.emit('SCHEDULE_UPDATED');
              loadSchedules();
            } catch (error) {
              Alert.alert('Error', 'Failed to cancel schedule');
            }
          },
        },
      ]
    );
  };

  const handleGo = (schedule) => {
    navigation.navigate({
      name: 'Record',
      params: { schedule },
      merge: true,
    });
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.headerButton}>
          <Icon name="arrow-back" size={25} color="#000000" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>My Schedules</Text>
        <View style={styles.headerButton} />
      </View>

      <View style={styles.tabsContainer}>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'scheduled' && styles.tabActive]}
          onPress={() => setActiveTab('scheduled')}
        >
          <Text style={[styles.tabText, activeTab === 'scheduled' && styles.tabTextActive]}>
            {`Scheduled${counts.scheduled ? ` (${counts.scheduled})` : ''}`}
          </Text>
          {activeTab === 'scheduled' && <View style={styles.tabIndicator} />}
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.tab, activeTab === 'completed' && styles.tabActive]}
          onPress={() => setActiveTab('completed')}
        >
          <Text style={[styles.tabText, activeTab === 'completed' && styles.tabTextActive]}>
            {`Completed${counts.completed ? ` (${counts.completed})` : ''}`}
          </Text>
          {activeTab === 'completed' && <View style={styles.tabIndicator} />}
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.tab, activeTab === 'cancelled' && styles.tabActive]}
          onPress={() => setActiveTab('cancelled')}
        >
          <Text style={[styles.tabText, activeTab === 'cancelled' && styles.tabTextActive]}>
            {`Cancelled${counts.cancelled ? ` (${counts.cancelled})` : ''}`}
          </Text>
          {activeTab === 'cancelled' && <View style={styles.tabIndicator} />}
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#000000" />
        </View>
      ) : schedules.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Icon name="calendar-outline" size={60} color="#D1D5DB" />
          <Text style={styles.emptyText}>No schedules found</Text>
        </View>
      ) : (
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {schedules.map((schedule) => (
            <ScheduleCard
              key={schedule.id}
              schedule={schedule}
              onEdit={() => handleEdit(schedule)}
              onDelete={() => handleDelete(schedule.id)}
              onCancel={() => handleCancelSchedule(schedule.id)}
              onGo={() => handleGo(schedule)}
              activeTab={activeTab}
            />
          ))}
        </ScrollView>
      )}

      {showEditModal && editingSchedule && (
        <EditScheduleModal
          visible={showEditModal}
          schedule={editingSchedule}
          onClose={() => {
            setShowEditModal(false);
            setEditingSchedule(null);
          }}
          onSave={async (updatedData) => {
            try {
              await updateSchedule(editingSchedule.id, updatedData);
              DeviceEventEmitter.emit('SCHEDULE_UPDATED');
              setShowEditModal(false);
              setEditingSchedule(null);
              loadSchedules();
              Alert.alert('Success', 'Schedule updated successfully');
            } catch (error) {
              Alert.alert('Error', 'Failed to update schedule');
            }
          }}
        />
      )}
    </SafeAreaView>
    );
  };

const ScheduleCard = ({ schedule, onEdit, onDelete, onCancel, onGo, activeTab }) => {
  const dateInfo = React.useMemo(() => {
    if (!schedule?.scheduledDate) {
      return {
        badgeTop: '--',
        badgeBottom: '--',
        time: '',
        relative: '',
      };
    }

    const date = schedule.scheduledDate.toDate ? schedule.scheduledDate.toDate() : new Date(schedule.scheduledDate);
    const now = new Date();
    const diffTime = date.setHours(0, 0, 0, 0) - now.setHours(0, 0, 0, 0);
    const diffDays = Math.round(diffTime / (1000 * 60 * 60 * 24));

    let relative = '';
    if (diffDays === 0) relative = 'Today';
    else if (diffDays === 1) relative = 'Tomorrow';
    else if (diffDays === -1) relative = 'Yesterday';
    else relative = date.toLocaleDateString('en-US', { weekday: 'short' });

    return {
      badgeTop: date.toLocaleDateString('en-US', { weekday: 'short' }),
      badgeBottom: date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
      time: date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }),
      relative,
    };
  }, [schedule?.scheduledDate]);

  const reminderLabels = {
    none: 'No reminder',
    '0m': 'At start time',
    '10m': '10 min before',
    '15m': '15 min before',
    '30m': '30 min before',
    '1h': '1 hour before',
    '2h': '2 hours before',
  };

  const statusKey = (schedule?.status || activeTab || 'scheduled').toLowerCase();
  const statusLabel = statusKey === 'completed'
    ? 'Completed'
    : statusKey === 'cancelled'
      ? 'Cancelled'
      : 'Scheduled';

  const distanceValue = Number(schedule?.distance);
  const formattedDistance =
    Number.isFinite(distanceValue) && distanceValue > 0 ? `${distanceValue.toFixed(1)} km` : '—';

  const formattedDuration = schedule?.duration ? `${schedule.duration} min` : '—';
  const showReminder = schedule?.reminderTime && schedule.reminderTime !== 'none';
  const reminderLabel = reminderLabels[schedule?.reminderTime] || 'Reminder set';

  return (
    <View style={styles.scheduleCard}>
      <View style={styles.cardTopRow}>
        <View style={styles.dateColumn}>
          <View style={styles.dateBadge}>
            <Text style={styles.dateBadgeDay}>{dateInfo.badgeTop}</Text>
            <Text style={styles.dateBadgeDate}>{dateInfo.badgeBottom}</Text>
          </View>
          {dateInfo.time ? <Text style={styles.timeText}>{dateInfo.time}</Text> : null}
          {dateInfo.relative ? <Text style={styles.timeHint}>{dateInfo.relative}</Text> : null}
        </View>

        <View style={styles.cardTopRight}>
          <View
            style={[
              styles.statusBadge,
              statusKey === 'completed'
                ? styles.statusBadgeCompleted
                : statusKey === 'cancelled'
                  ? styles.statusBadgeCancelled
                  : styles.statusBadgeScheduled,
            ]}
          >
            <Text
              style={[
                styles.statusBadgeText,
                statusKey === 'completed'
                  ? styles.statusBadgeTextCompleted
                  : statusKey === 'cancelled'
                    ? styles.statusBadgeTextCancelled
                    : null,
              ]}
            >
              {statusLabel}
            </Text>
          </View>

          <View style={styles.headerActions}>
            <TouchableOpacity style={styles.iconButton} onPress={onEdit} accessibilityLabel="Edit schedule">
              <Icon name="create-outline" size={18} color="#111827" />
            </TouchableOpacity>
            <TouchableOpacity style={styles.iconButton} onPress={onDelete} accessibilityLabel="Delete schedule">
              <Icon name="trash-outline" size={18} color="#111827" />
            </TouchableOpacity>
          </View>
        </View>
      </View>

      <View style={styles.routeSection}>
        <View style={styles.timeline}>
          <View style={[styles.timelineDot, styles.timelineDotStart]} />
          <View style={styles.timelineLine} />
          <View style={[styles.timelineDot, styles.timelineDotEnd]} />
        </View>
        <View style={styles.routeDetails}>
          <View style={styles.routePointBlock}>
            <Text style={styles.routePointLabel}>Start</Text>
            <Text style={styles.routePointText} numberOfLines={1}>
              {schedule?.startPoint?.name || 'Unknown'}
            </Text>
          </View>
          <View style={styles.routePointBlock}>
            <Text style={styles.routePointLabel}>Destination</Text>
            <Text style={styles.routePointText} numberOfLines={1}>
              {schedule?.destinationPoint?.name || 'Unknown'}
            </Text>
          </View>
        </View>
      </View>

      <View style={styles.cardMetaRow}>
        <View style={styles.metricGroup}>
          <View style={styles.metricItem}>
            <Icon name="navigate-outline" size={16} color="#4B5563" />
            <Text style={styles.metricValue}>{formattedDistance}</Text>
          </View>
          <View style={styles.metricItem}>
            <Icon name="time-outline" size={16} color="#4B5563" />
            <Text style={styles.metricValue}>{formattedDuration}</Text>
          </View>
        </View>
        {showReminder && (
          <View style={styles.reminderChip}>
            <Icon name="notifications-outline" size={14} color="#111827" />
            <Text style={styles.reminderChipText}>{reminderLabel}</Text>
          </View>
        )}
      </View>

      {schedule?.parkingLocation?.name ? (
        <View style={styles.parkingRow}>
          <Icon name="car-outline" size={16} color="#4B5563" />
          <Text style={styles.parkingText} numberOfLines={1}>
            {schedule.parkingLocation.name}
          </Text>
        </View>
      ) : null}

      {statusKey === 'scheduled' && (
        <View style={styles.cardActions}>
          <TouchableOpacity style={styles.goButton} onPress={onGo}>
            <Icon name="navigate" size={18} color="#FFFFFF" />
            <Text style={styles.goButtonText}>Start navigation</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.cancelButton} onPress={onCancel}>
            <Text style={styles.cancelButtonText}>Cancel</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
};

const EditScheduleModal = ({ visible, schedule, onClose, onSave }) => {
  const [formData, setFormData] = useState({
    scheduledDate: new Date(),
    reminderTime: 'none',
  });
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showTimePicker, setShowTimePicker] = useState(false);

  useEffect(() => {
    if (schedule) {
      const date = schedule.scheduledDate?.toDate ? schedule.scheduledDate.toDate() : new Date(schedule.scheduledDate);
      setFormData({
        scheduledDate: date || new Date(),
        reminderTime: schedule.reminderTime || 'none',
      });
    }
  }, [schedule]);

  const handleSave = () => {
    onSave({
      scheduledDate: formData.scheduledDate,
      reminderTime: formData.reminderTime,
    });
  };

  const handleDateChange = (selectedDate) => {
    if (!selectedDate) return;
    setFormData(prev => {
      const base = new Date(prev.scheduledDate || new Date());
      base.setFullYear(selectedDate.getFullYear(), selectedDate.getMonth(), selectedDate.getDate());
      return { ...prev, scheduledDate: base };
    });
  };

  const handleTimeChange = (selectedTime) => {
    if (!selectedTime) return;
    setFormData(prev => {
      const base = new Date(prev.scheduledDate || new Date());
      base.setHours(selectedTime.getHours(), selectedTime.getMinutes(), 0, 0);
      return { ...prev, scheduledDate: base };
    });
  };

  const reminderOptions = [
    { label: 'No reminder', value: 'none' },
    { label: 'At time of event', value: '0m' },
    { label: '10 minutes before', value: '10m' },
    { label: '15 minutes before', value: '15m' },
    { label: '30 minutes before', value: '30m' },
    { label: '1 hour before', value: '1h' },
    { label: '2 hours before', value: '2h' },
  ];

  const formattedDate = formData.scheduledDate
    ? formData.scheduledDate.toLocaleDateString('en-US', {
        weekday: 'short',
        month: 'long',
        day: 'numeric',
        year: 'numeric',
      })
    : 'Select date';

  const formattedTime = formData.scheduledDate
    ? formData.scheduledDate.toLocaleTimeString('en-US', {
        hour: '2-digit',
        minute: '2-digit',
      })
    : '--:--';

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <SafeAreaView style={styles.modalSafeArea}>
        <View style={styles.modalHeader}>
          <TouchableOpacity onPress={onClose} style={styles.modalIconButton} accessibilityLabel="Close edit schedule">
            <Icon name="close" size={22} color="#111827" />
          </TouchableOpacity>
          <Text style={styles.modalTitle}>Edit schedule</Text>
          <TouchableOpacity onPress={handleSave} style={styles.modalSaveButton} accessibilityLabel="Save schedule">
            <Icon name="checkmark" size={20} color="#FFFFFF" />
          </TouchableOpacity>
        </View>

        <ScrollView
          style={styles.modalScroll}
          contentContainerStyle={styles.modalContent}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.modalSection}>
            <Text style={styles.sectionTitle}>Route overview</Text>
            <View style={styles.modalCard}>
              <View style={styles.routeSection}>
                <View style={styles.timeline}>
                  <View style={[styles.timelineDot, styles.timelineDotStart]} />
                  <View style={styles.timelineLine} />
                  <View style={[styles.timelineDot, styles.timelineDotEnd]} />
                </View>
                <View style={styles.routeDetails}>
                  <View style={styles.routePointBlock}>
                    <Text style={styles.routePointLabel}>Start</Text>
                    <Text style={styles.routePointText} numberOfLines={1}>
                      {schedule?.startPoint?.name || 'Unknown'}
                    </Text>
                  </View>
                  <View style={styles.routePointBlock}>
                    <Text style={styles.routePointLabel}>Destination</Text>
                    <Text style={styles.routePointText} numberOfLines={1}>
                      {schedule?.destinationPoint?.name || 'Unknown'}
                    </Text>
                  </View>
                </View>
              </View>

              <View style={styles.cardMetaRow}>
                <View style={styles.metricGroup}>
                  <View style={styles.metricItem}>
                    <Icon name="navigate-outline" size={16} color="#4B5563" />
                    <Text style={styles.metricValue}>
                      {Number.isFinite(Number(schedule?.distance))
                        ? `${Number(schedule?.distance).toFixed(1)} km`
                        : '—'}
                    </Text>
                  </View>
                  <View style={styles.metricItem}>
                    <Icon name="time-outline" size={16} color="#4B5563" />
                    <Text style={styles.metricValue}>
                      {schedule?.duration ? `${schedule.duration} min` : '—'}
                    </Text>
                  </View>
                </View>
              </View>
            </View>
          </View>

          <View style={styles.modalSection}>
            <Text style={styles.sectionTitle}>Schedule</Text>
            <View style={styles.selectionRow}>
              <TouchableOpacity
                style={styles.selectionCard}
                onPress={() => setShowDatePicker(true)}
              >
                <View style={styles.selectionIcon}>
                  <Icon name="calendar-outline" size={20} color="#111827" />
                </View>
                <View style={styles.selectionCopy}>
                  <Text style={styles.selectionLabel}>Date</Text>
                  <Text style={styles.selectionValue}>{formattedDate}</Text>
                </View>
                <Icon name="chevron-forward" size={18} color="#9CA3AF" />
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.selectionCard}
                onPress={() => setShowTimePicker(true)}
              >
                <View style={styles.selectionIcon}>
                  <Icon name="time-outline" size={20} color="#111827" />
                </View>
                <View style={styles.selectionCopy}>
                  <Text style={styles.selectionLabel}>Time</Text>
                  <Text style={styles.selectionValue}>{formattedTime}</Text>
                </View>
                <Icon name="chevron-forward" size={18} color="#9CA3AF" />
              </TouchableOpacity>
            </View>
          </View>

          <View style={styles.modalSection}>
            <Text style={styles.sectionTitle}>Reminder</Text>
            <View style={styles.chipGroup}>
              {reminderOptions.map(option => {
                const active = formData.reminderTime === option.value;
                return (
                  <TouchableOpacity
                    key={option.value}
                    style={[styles.chip, active && styles.chipActive]}
                    onPress={() => setFormData(prev => ({ ...prev, reminderTime: option.value }))}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>
                      {option.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        </ScrollView>

        {showDatePicker && (
          <DateTimePicker
            value={formData.scheduledDate || new Date()}
            mode="date"
            display="spinner"
            onChange={(_, selectedDate) => {
              setShowDatePicker(false);
              if (selectedDate) {
                handleDateChange(selectedDate);
              }
            }}
          />
        )}

        {showTimePicker && (
          <DateTimePicker
            value={formData.scheduledDate || new Date()}
            mode="time"
            display="spinner"
            onChange={(_, selectedTime) => {
              setShowTimePicker(false);
              if (selectedTime) {
                handleTimeChange(selectedTime);
              }
            }}
          />
        )}
      </SafeAreaView>
    </Modal>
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
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  headerButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#111827',
    letterSpacing: -0.6,
  },
  tabsContainer: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
    backgroundColor: '#FFFFFF',
  },
  tab: {
    flex: 1,
    paddingVertical: 14,
    alignItems: 'center',
    position: 'relative',
  },
  tabActive: {},
  tabText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#6B7280',
    letterSpacing: -0.2,
  },
  tabTextActive: {
    color: '#111827',
    fontWeight: '700',
  },
  tabIndicator: {
    position: 'absolute',
    bottom: 0,
    left: 24,
    right: 24,
    height: 2,
    backgroundColor: '#111827',
    borderRadius: 999,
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
    gap: 12,
  },
  emptyText: {
    fontSize: 16,
    color: '#9CA3AF',
    fontWeight: '500',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingVertical: 20,
    gap: 18,
  },
  scheduleCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    padding: 20,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.04,
    shadowRadius: 12,
    elevation: 3,
  },
  cardTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  dateColumn: {
    gap: 6,
  },
  dateBadge: {
    backgroundColor: '#111827',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    alignSelf: 'flex-start',
  },
  dateBadgeDay: {
    fontSize: 12,
    fontWeight: '600',
    color: '#F9FAFB',
    letterSpacing: -0.2,
  },
  dateBadgeDate: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: -0.3,
  },
  timeText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#111827',
  },
  timeHint: {
    fontSize: 12,
    fontWeight: '500',
    color: '#9CA3AF',
  },
  cardTopRight: {
    alignItems: 'flex-end',
    gap: 12,
  },
  statusBadge: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: '#F3F4F6',
  },
  statusBadgeScheduled: {
    backgroundColor: '#F3F4F6',
  },
  statusBadgeCompleted: {
    backgroundColor: '#ECFDF5',
  },
  statusBadgeCancelled: {
    backgroundColor: '#FEF2F2',
  },
  statusBadgeText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#111827',
    letterSpacing: -0.2,
  },
  statusBadgeTextCompleted: {
    color: '#047857',
  },
  statusBadgeTextCancelled: {
    color: '#B91C1C',
  },
  headerActions: {
    flexDirection: 'row',
    gap: 8,
  },
  iconButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
  },
  routeSection: {
    flexDirection: 'row',
    marginTop: 20,
  },
  timeline: {
    alignItems: 'center',
    marginRight: 16,
  },
  timelineDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#D1D5DB',
  },
  timelineDotStart: {
    backgroundColor: '#10B981',
  },
  timelineDotEnd: {
    backgroundColor: '#EF4444',
  },
  timelineLine: {
    width: 2,
    flex: 1,
    backgroundColor: '#E5E7EB',
    marginVertical: 6,
  },
  routeDetails: {
    flex: 1,
    gap: 18,
  },
  routePointBlock: {
    gap: 4,
  },
  routePointLabel: {
    fontSize: 12,
    fontWeight: '500',
    color: '#6B7280',
    letterSpacing: -0.2,
  },
  routePointText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#111827',
    letterSpacing: -0.3,
  },
  cardMetaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 20,
  },
  metricGroup: {
    flexDirection: 'row',
    gap: 16,
  },
  metricItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  metricValue: {
    fontSize: 14,
    fontWeight: '600',
    color: '#111827',
  },
  reminderChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#F3F4F6',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  reminderChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#111827',
  },
  parkingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 18,
  },
  parkingText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '500',
    color: '#4B5563',
    letterSpacing: -0.2,
  },
  cardActions: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 20,
  },
  goButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#111827',
    borderRadius: 14,
    paddingVertical: 14,
  },
  goButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#FFFFFF',
    letterSpacing: -0.2,
  },
  cancelButton: {
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
  },
  cancelButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#111827',
    letterSpacing: -0.2,
  },
  modalSafeArea: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  modalIconButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#111827',
    letterSpacing: -0.3,
  },
  modalSaveButton: {
    backgroundColor: '#111827',
    paddingHorizontal: 18,
    paddingVertical: 8,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalScroll: {
    flex: 1,
  },
  modalContent: {
    paddingHorizontal: 20,
    paddingBottom: 40,
    paddingTop: 20,
    gap: 28,
  },
  modalSection: {
    gap: 16,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: '#111827',
    letterSpacing: -0.2,
  },
  modalCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    padding: 20,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 2,
  },
  selectionRow: {
    gap: 12,
  },
  selectionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#F9FAFB',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  selectionIcon: {
    width: 36,
    height: 36,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  selectionCopy: {
    flex: 1,
  },
  selectionLabel: {
    fontSize: 12,
    fontWeight: '500',
    color: '#6B7280',
    letterSpacing: -0.2,
  },
  selectionValue: {
    fontSize: 15,
    fontWeight: '600',
    color: '#111827',
    letterSpacing: -0.3,
  },
  chipGroup: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: '#F3F4F6',
  },
  chipActive: {
    backgroundColor: '#111827',
  },
  chipText: {
    fontSize: 13,
    fontWeight: '500',
    color: '#111827',
  },
  chipTextActive: {
    color: '#FFFFFF',
    fontWeight: '600',
  },
});

export default HikeCalendarScreen;
