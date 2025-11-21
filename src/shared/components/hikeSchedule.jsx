import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  TouchableOpacity,
  Modal,
  ScrollView,
} from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import Icon from 'react-native-vector-icons/Ionicons';
import { MAPBOX_ACCESS_TOKEN } from '../../config/mapboxConfig';

const HikeScheduleModal = ({
  visible,
  routeDetails,
  onClose,
  currentLocation,
  onParkingLocationSet,
  onParkingModeChange,
  parkingLocation: externalParkingLocation,
}) => {
  const [activeTab, setActiveTab] = useState('overview');
  const [isScheduleLater, setIsScheduleLater] = useState(false);
  const [scheduledDate, setScheduledDate] = useState(new Date());
  const [reminderTime, setReminderTime] = useState('none');
  const [parkingLocation, setParkingLocation] = useState(null);
  const [parkingQuery, setParkingQuery] = useState('');
  const [parkingResults, setParkingResults] = useState([]);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showTimePicker, setShowTimePicker] = useState(false);
  const [showReminderPicker, setShowReminderPicker] = useState(false);
  const searchTimeout = useRef(null);
  const parkingInputRef = useRef(null);

  const reminderOptions = [
    { label: 'No reminder', value: 'none' },
    { label: 'At time of event', value: '0m' },
    { label: '10 minutes before', value: '10m' },
    { label: '15 minutes before', value: '15m' },
    { label: '30 minutes before', value: '30m' },
    { label: '1 hour before', value: '1h' },
    { label: '2 hours before', value: '2h' },
  ];

  useEffect(() => {
    if (externalParkingLocation && activeTab === 'parking') {
      setParkingLocation(externalParkingLocation);
      setParkingQuery(externalParkingLocation.name || '');
      setParkingResults([]);
    }
  }, [externalParkingLocation, activeTab]);

  useEffect(() => {
    if (onParkingModeChange) {
      onParkingModeChange(activeTab === 'parking');
    }
  }, [activeTab, onParkingModeChange]);

  useEffect(() => {
    if (parkingQuery.trim().length >= 2 && activeTab === 'parking') {
      if (searchTimeout.current) {
        clearTimeout(searchTimeout.current);
      }

      searchTimeout.current = setTimeout(() => {
        performParkingSearch(parkingQuery);
      }, 300);
    } else {
      setParkingResults([]);
    }

    return () => {
      if (searchTimeout.current) {
        clearTimeout(searchTimeout.current);
      }
    };
  }, [parkingQuery, activeTab]);

  if (!visible || !routeDetails) return null;

  const performParkingSearch = async query => {
    try {
      const proximity = currentLocation
        ? `${currentLocation.longitude},${currentLocation.latitude}`
        : '106.6297,10.8231';

      const searchBoxUrl =
        `https://api.mapbox.com/search/searchbox/v1/suggest?` +
        `q=${encodeURIComponent(query)}&` +
        `proximity=${proximity}&` +
        `types=poi,place,address,street&` +
        `language=en&` +
        `limit=10&` +
        `session_token=${Date.now()}&` +
        `access_token=${MAPBOX_ACCESS_TOKEN}`;

      const response = await fetch(searchBoxUrl);
      const data = await response.json();

      if (data.suggestions?.length > 0) {
        const uniqueSuggestions = data.suggestions.filter(
          (suggestion, index, self) => {
            const firstIndex = self.findIndex(
              s =>
                s.mapbox_id === suggestion.mapbox_id ||
                (s.name === suggestion.name &&
                  s.place_formatted === suggestion.place_formatted),
            );
            return index === firstIndex;
          },
        );

        const features = uniqueSuggestions
          .map(suggestion => ({
            id: suggestion.mapbox_id || suggestion.name,
            text: suggestion.name || suggestion.address || '',
            place_name:
              suggestion.full_address ||
              suggestion.place_formatted ||
              suggestion.name ||
              '',
            center: [0, 0],
            geometry: { coordinates: [0, 0] },
            place_type: [suggestion.feature_type || 'place'],
            relevance: 1,
            properties: {
              mapbox_id: suggestion.mapbox_id,
              feature_type: suggestion.feature_type,
            },
          }))
          .slice(0, 8);

        setParkingResults(features);
      } else {
        setParkingResults([]);
      }
    } catch (error) {
      setParkingResults([]);
    }
  };

  const handleSelectParkingResult = async result => {
    if (result.properties?.mapbox_id) {
      const retrieveUrl =
        `https://api.mapbox.com/search/searchbox/v1/retrieve/${result.properties.mapbox_id}?` +
        `session_token=${Date.now()}&` +
        `access_token=${MAPBOX_ACCESS_TOKEN}`;

      const response = await fetch(retrieveUrl);
      const data = await response.json();

      if (data.features?.length > 0) {
        const feature = data.features[0];
        const coords = feature.geometry?.coordinates;

        if (coords?.length === 2) {
          let displayName = result.text || feature.properties?.name || '';
          const fullAddress =
            feature.properties?.full_address ||
            feature.properties?.place_formatted ||
            result.place_name ||
            '';

          const cleanAddress = fullAddress
            .replace(/,?\s*\d{4,6}\s*,?\s*/g, ', ')
            .replace(/,\s*,/g, ',')
            .trim();

          if (displayName && !cleanAddress.includes(displayName)) {
            displayName = `${displayName}, ${cleanAddress}`;
          } else {
            displayName = cleanAddress;
          }

          const location = {
            name: displayName,
            coordinates: coords,
            latitude: coords[1],
            longitude: coords[0],
          };

          setParkingLocation(location);
          setParkingQuery('');
          setParkingResults([]);

          setTimeout(() => {
            if (parkingInputRef.current) {
              parkingInputRef.current.setNativeProps({
                selection: { start: 0, end: 0 },
              });
            }
          }, 0);

          if (onParkingLocationSet) {
            onParkingLocationSet(location);
          }
        }
      }
    }
  };

  const handleSaveSchedule = () => {
    const scheduleData = {
      start: routeDetails.start,
      destination: routeDetails.destination,
      distance: routeDetails.distance,
      duration: routeDetails.duration,
      scheduledDate: isScheduleLater ? scheduledDate : new Date(),
      reminderTime: reminderTime,
      parkingLocation: parkingLocation ? {
        name: parkingLocation.name,
        latitude: parkingLocation.latitude,
        longitude: parkingLocation.longitude,
      } : null,
    };

    setScheduledDate(new Date());
    setReminderTime('none');
    setParkingLocation(null);
    setParkingQuery('');
    setActiveTab('overview');
    setIsScheduleLater(false);

    onClose({ clearRoute: false, scheduleData });
  };

  const handleScheduleModeChange = scheduleLater => {
    setIsScheduleLater(scheduleLater);
    if (!scheduleLater) {
      const now = new Date();
      const minutes = Math.round(now.getMinutes() / 10) * 10;
      now.setMinutes(minutes);
      now.setSeconds(0);
      now.setMilliseconds(0);
      setScheduledDate(now);
      setReminderTime('none');
    } else {
      const later = new Date();
      later.setHours(later.getHours() + 1);
      const minutes = Math.round(later.getMinutes() / 10) * 10;
      later.setMinutes(minutes);
      later.setSeconds(0);
      later.setMilliseconds(0);
      setScheduledDate(later);
    }
  };

  const handleDateChange = (event, selectedDate) => {
    setShowDatePicker(false);
    if (selectedDate) {
      const newDate = new Date(scheduledDate);
      newDate.setFullYear(selectedDate.getFullYear());
      newDate.setMonth(selectedDate.getMonth());
      newDate.setDate(selectedDate.getDate());
      setScheduledDate(newDate);
    }
  };

  const handleTimeChange = (event, selectedTime) => {
    setShowTimePicker(false);
    if (selectedTime) {
      const newDate = new Date(scheduledDate);
      newDate.setHours(selectedTime.getHours());
      const minutes = Math.round(selectedTime.getMinutes() / 10) * 10;
      newDate.setMinutes(minutes);
      newDate.setSeconds(0);
      newDate.setMilliseconds(0);
      setScheduledDate(newDate);
    }
  };

  const getReminderLabel = value => {
    return (
      reminderOptions.find(opt => opt.value === value)?.label || 'No reminder'
    );
  };

  const formatDuration = minutes => {
    if (minutes >= 60) {
      const hours = Math.floor(minutes / 60);
      const mins = minutes % 60;
      if (mins === 0) {
        return `${hours}h`;
      }
      return `${hours}h ${mins}m`;
    }
    return `${minutes} mins`;
  };

  return (
    <>
      <View style={styles.modalContainer} pointerEvents="box-none">
        <View style={styles.modalContent} pointerEvents="auto">
          <View style={styles.tabBar}>
            <View style={styles.tabContainer}>
              <TouchableOpacity
                style={styles.tab}
                onPress={() => setActiveTab('overview')}
              >
                <Text
                  style={[
                    styles.tabText,
                    activeTab === 'overview' && styles.tabTextActive,
                  ]}
                >
                  Overview
                </Text>
                {activeTab === 'overview' && (
                  <View style={styles.tabUnderline} />
                )}
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.tab}
                onPress={() => setActiveTab('schedule')}
              >
                <Text
                  style={[
                    styles.tabText,
                    activeTab === 'schedule' && styles.tabTextActive,
                  ]}
                >
                  Schedule
                </Text>
                {activeTab === 'schedule' && (
                  <View style={styles.tabUnderline} />
                )}
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.tab}
                onPress={() => setActiveTab('parking')}
              >
                <Text
                  style={[
                    styles.tabText,
                    activeTab === 'parking' && styles.tabTextActive,
                  ]}
                >
                  Parking
                </Text>
                {activeTab === 'parking' && (
                  <View style={styles.tabUnderline} />
                )}
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              onPress={handleSaveSchedule}
              style={styles.saveButton}
            >
              <Text style={styles.saveButtonText}>Save</Text>
            </TouchableOpacity>
          </View>

          <ScrollView
            style={styles.content}
            showsVerticalScrollIndicator={false}
          >
            {activeTab === 'overview' && (
              <View style={styles.tabContent}>
                <View style={styles.overviewContainer}>
                  <View style={styles.overviewCard}>
                    <Icon name="footsteps-outline" size={28} color="#000000" />
                    <View style={styles.overviewCardContent}>
                      <Text style={styles.overviewCardLabel}>Distance</Text>
                      <Text style={styles.overviewCardValue}>
                        {routeDetails.distance} km
                      </Text>
                    </View>
                  </View>

                  <View style={styles.overviewCard}>
                    <Icon name="time-outline" size={28} color="#000000" />
                    <View style={styles.overviewCardContent}>
                      <Text style={styles.overviewCardLabel}>Duration</Text>
                      <Text style={styles.overviewCardValue}>
                        {formatDuration(routeDetails.duration)}
                      </Text>
                    </View>
                  </View>
                </View>
              </View>
            )}

            {activeTab === 'schedule' && (
              <View style={styles.tabContent}>
                <View style={styles.modeSelector}>
                  <TouchableOpacity
                    style={[
                      styles.modeButton,
                      !isScheduleLater && styles.modeButtonActive,
                    ]}
                    onPress={() => handleScheduleModeChange(false)}
                  >
                    <Text
                      style={[
                        styles.modeButtonText,
                        !isScheduleLater && styles.modeButtonTextActive,
                      ]}
                    >
                      Now
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[
                      styles.modeButton,
                      isScheduleLater && styles.modeButtonActive,
                    ]}
                    onPress={() => handleScheduleModeChange(true)}
                  >
                    <Text
                      style={[
                        styles.modeButtonText,
                        isScheduleLater && styles.modeButtonTextActive,
                      ]}
                    >
                      Later
                    </Text>
                  </TouchableOpacity>
                </View>

                <View style={styles.dateTimeRow}>
                  <TouchableOpacity
                    style={[
                      styles.dateTimeCard,
                      !isScheduleLater && styles.dateTimeCardDisabled,
                    ]}
                    onPress={() => isScheduleLater && setShowDatePicker(true)}
                    disabled={!isScheduleLater}
                  >
                    <Icon
                      name="calendar-outline"
                      size={20}
                      color={!isScheduleLater ? '#D1D5DB' : '#000000'}
                    />
                    <Text
                      style={[
                        styles.dateTimeValue,
                        !isScheduleLater && styles.dateTimeValueDisabled,
                      ]}
                    >
                      {scheduledDate.toLocaleDateString('en-US', {
                        month: 'short',
                        day: 'numeric',
                        year: 'numeric',
                      })}
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[
                      styles.dateTimeCard,
                      !isScheduleLater && styles.dateTimeCardDisabled,
                    ]}
                    onPress={() => isScheduleLater && setShowTimePicker(true)}
                    disabled={!isScheduleLater}
                  >
                    <Icon
                      name="time-outline"
                      size={20}
                      color={!isScheduleLater ? '#D1D5DB' : '#000000'}
                    />
                    <Text
                      style={[
                        styles.dateTimeValue,
                        !isScheduleLater && styles.dateTimeValueDisabled,
                      ]}
                    >
                      {scheduledDate.toLocaleTimeString('en-US', {
                        hour: '2-digit',
                        minute: '2-digit',
                        hour12: false,
                      })}
                    </Text>
                  </TouchableOpacity>
                </View>

                <TouchableOpacity
                  style={[
                    styles.reminderCard,
                    !isScheduleLater && styles.reminderCardDisabled,
                  ]}
                  onPress={() => isScheduleLater && setShowReminderPicker(true)}
                  disabled={!isScheduleLater}
                >
                  <Icon
                    name="notifications-outline"
                    size={20}
                    color={!isScheduleLater ? '#D1D5DB' : '#000000'}
                  />
                  <Text
                    style={[
                      styles.reminderValue,
                      !isScheduleLater && styles.reminderValueDisabled,
                    ]}
                  >
                    {!isScheduleLater
                      ? 'No reminder'
                      : getReminderLabel(reminderTime)}
                  </Text>
                  <Icon
                    name="chevron-forward"
                    size={18}
                    color={!isScheduleLater ? '#E5E7EB' : '#D1D5DB'}
                  />
                </TouchableOpacity>
              </View>
            )}

            {activeTab === 'parking' && (
              <View style={styles.tabContent}>
                <View style={styles.parkingSection}>
                  <View style={styles.parkingInputWrapper}>
                    <TextInput
                      ref={parkingInputRef}
                      style={styles.parkingSearchInput}
                      value={parkingQuery}
                      onChangeText={text => {
                        setParkingQuery(text);
                        if (text === '') {
                          setParkingLocation(null);
                          if (onParkingLocationSet) {
                            onParkingLocationSet(null);
                          }
                        }
                      }}
                      placeholder="Search parking or tap on map"
                      placeholderTextColor="#9CA3AF"
                    />
                    {parkingLocation || parkingQuery ? (
                      <TouchableOpacity
                        style={styles.inputActionButton}
                        onPress={() => {
                          setParkingQuery('');
                          setParkingLocation(null);
                          setParkingResults([]);
                          if (onParkingLocationSet) {
                            onParkingLocationSet(null);
                          }
                        }}
                      >
                        <Icon name="close-circle" size={20} color="#9CA3AF" />
                      </TouchableOpacity>
                    ) : (
                      <View style={styles.inputActionButton}>
                        <Icon name="search" size={20} color="#9CA3AF" />
                      </View>
                    )}
                  </View>

                  {parkingLocation && !parkingQuery && (
                    <View style={styles.selectedParkingCard}>
                      <Icon name="checkmark-circle" size={22} color="#10B981" />
                      <Text
                        style={styles.selectedParkingText}
                        numberOfLines={2}
                      >
                        {parkingLocation.name}
                      </Text>
                    </View>
                  )}

                  {parkingResults.length > 0 &&
                    !parkingLocation &&
                    parkingQuery && (
                      <ScrollView
                        style={styles.parkingResultsContainer}
                        nestedScrollEnabled
                      >
                        {parkingResults.map((result, index) => (
                          <TouchableOpacity
                            key={result.id || index}
                            style={styles.parkingResultItem}
                            onPress={() => handleSelectParkingResult(result)}
                          >
                            <Icon name="location" size={18} color="#6B7280" />
                            <View style={styles.parkingResultText}>
                              <Text
                                style={styles.parkingResultName}
                                numberOfLines={1}
                              >
                                {result.text}
                              </Text>
                              <Text
                                style={styles.parkingResultAddress}
                                numberOfLines={1}
                              >
                                {result.place_name}
                              </Text>
                            </View>
                          </TouchableOpacity>
                        ))}
                      </ScrollView>
                    )}
                </View>
              </View>
            )}
          </ScrollView>
        </View>
      </View>

      {showDatePicker && (
        <DateTimePicker
          value={scheduledDate}
          mode="date"
          display="spinner"
          onChange={handleDateChange}
          minimumDate={new Date()}
        />
      )}

      {showTimePicker && (
        <DateTimePicker
          value={scheduledDate}
          mode="time"
          display="spinner"
          onChange={handleTimeChange}
          minuteInterval={10}
          is24Hour={true}
        />
      )}

      <Modal
        visible={showReminderPicker}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setShowReminderPicker(false)}
      >
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setShowReminderPicker(false)}
        >
          <View style={styles.reminderPickerContainer}>
            <View style={styles.reminderPickerHeader}>
              <Text style={styles.reminderPickerTitle}>Reminder Time</Text>
              <TouchableOpacity onPress={() => setShowReminderPicker(false)}>
                <Icon name="close" size={22} color="#000000" />
              </TouchableOpacity>
            </View>
            <ScrollView style={styles.reminderPickerList}>
              {reminderOptions.map(option => (
                <TouchableOpacity
                  key={option.value}
                  style={[
                    styles.reminderOption,
                    reminderTime === option.value &&
                      styles.reminderOptionSelected,
                  ]}
                  onPress={() => {
                    setReminderTime(option.value);
                    setShowReminderPicker(false);
                  }}
                >
                  <Text
                    style={[
                      styles.reminderOptionText,
                      reminderTime === option.value &&
                        styles.reminderOptionTextSelected,
                    ]}
                  >
                    {option.label}
                  </Text>
                  {reminderTime === option.value && (
                    <Icon name="checkmark" size={20} color="#10B981" />
                  )}
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </TouchableOpacity>
      </Modal>
    </>
  );
};

const styles = StyleSheet.create({
  modalContainer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: 'transparent',
  },
  modalContent: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 12,
    paddingBottom: 20,
  },
  tabBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  tabContainer: {
    flexDirection: 'row',
    gap: 20,
  },
  tab: {
    paddingVertical: 8,
    paddingHorizontal: 4,
    position: 'relative',
  },
  tabText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#9CA3AF',
    letterSpacing: -0.3,
  },
  tabTextActive: {
    color: '#000000',
    fontWeight: '600',
  },
  tabUnderline: {
    position: 'absolute',
    bottom: -10,
    left: 0,
    right: 0,
    height: 2,
    backgroundColor: '#000000',
  },
  saveButton: {
    backgroundColor: '#000000',
    paddingHorizontal: 18,
    paddingVertical: 9,
    borderRadius: 8,
  },
  saveButtonText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#FFFFFF',
    letterSpacing: -0.2,
  },
  content: {
    height: 200,
    paddingHorizontal: 16,
    paddingBottom: 12,
  },
  tabContent: {
    height: 200,
    gap: 10,
    paddingTop: 12,
    justifyContent: 'center',
  },
  overviewContainer: {
    gap: 10,
  },
  overviewCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: '#FAFAFA',
    borderRadius: 12,
    padding: 18,
  },
  overviewCardContent: {
    flex: 1,
  },
  overviewCardLabel: {
    fontSize: 12,
    fontWeight: '500',
    color: '#6B7280',
    marginBottom: 4,
    letterSpacing: -0.2,
  },
  overviewCardValue: {
    fontSize: 18,
    fontWeight: '700',
    color: '#000000',
    letterSpacing: -0.5,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  reminderPickerContainer: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    width: '100%',
    maxHeight: 400,
    overflow: 'hidden',
  },
  reminderPickerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  reminderPickerTitle: {
    fontSize: 17,
    fontWeight: '600',
    color: '#000000',
    letterSpacing: -0.4,
  },
  reminderPickerList: {
    maxHeight: 320,
  },
  reminderOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#F9FAFB',
  },
  reminderOptionSelected: {
    backgroundColor: '#F0FDF4',
  },
  reminderOptionText: {
    fontSize: 15,
    color: '#000000',
    letterSpacing: -0.2,
  },
  reminderOptionTextSelected: {
    fontWeight: '600',
    color: '#10B981',
  },
  modeSelector: {
    flexDirection: 'row',
    backgroundColor: '#F3F4F6',
    borderRadius: 10,
    padding: 3,
    marginBottom: 5,
  },
  modeButton: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modeButtonActive: {
    backgroundColor: '#000000',
  },
  modeButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#6B7280',
    letterSpacing: -0.2,
  },
  modeButtonTextActive: {
    color: '#FFFFFF',
  },
  dateTimeRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 5,
  },
  dateTimeCard: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    backgroundColor: '#FAFAFA',
    borderRadius: 10,
    paddingVertical: 16,
    paddingHorizontal: 12,
  },
  dateTimeCardDisabled: {
    opacity: 0.4,
  },
  dateTimeValue: {
    fontSize: 13,
    fontWeight: '600',
    color: '#000000',
    letterSpacing: -0.2,
  },
  dateTimeValueDisabled: {
    color: '#9CA3AF',
  },
  reminderCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#FAFAFA',
    borderRadius: 10,
    paddingVertical: 16,
    paddingHorizontal: 16,
  },
  reminderCardDisabled: {
    opacity: 0.4,
  },
  reminderValue: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    color: '#000000',
    letterSpacing: -0.2,
  },
  reminderValueDisabled: {
    color: '#9CA3AF',
  },
  parkingSection: {
    flex: 1,
  },
  parkingInputWrapper: {
    position: 'relative',
    marginBottom: 12,
  },
  parkingSearchInput: {
    fontSize: 14,
    fontWeight: '500',
    color: '#000000',
    letterSpacing: -0.2,
    paddingVertical: 14,
    paddingHorizontal: 16,
    paddingRight: 44,
    backgroundColor: '#F9FAFB',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  inputActionButton: {
    position: 'absolute',
    right: 12,
    top: '50%',
    transform: [{ translateY: -10 }],
    width: 20,
    height: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  selectedParkingCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 16,
    padding: 16,
    backgroundColor: '#F0FDF4',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#86EFAC',
  },
  selectedParkingText: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
    color: '#166534',
    letterSpacing: -0.2,
  },
  parkingResultsContainer: {
    maxHeight: 120,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  parkingResultItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  parkingResultText: {
    flex: 1,
  },
  parkingResultName: {
    fontSize: 14,
    fontWeight: '600',
    color: '#000000',
    marginBottom: 4,
    letterSpacing: -0.2,
  },
  parkingResultAddress: {
    fontSize: 12,
    color: '#6B7280',
    letterSpacing: -0.1,
  },
});

export default HikeScheduleModal;
