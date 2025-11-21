import React, { useState, useEffect, useRef, useContext, useCallback, useMemo } from 'react';
import { View, StyleSheet, StatusBar, TouchableOpacity, DeviceEventEmitter, Text, Image, Dimensions, Animated, Easing, Platform, Modal, ScrollView, Alert } from 'react-native';
import Icon from 'react-native-vector-icons/Ionicons';
import { useNavigation } from '@react-navigation/native';
import Mapbox, { Camera, MapView, LocationPuck, ShapeSource, LineLayer, MarkerView } from '@rnmapbox/maps';
import { MapStyles, MAPBOX_ACCESS_TOKEN } from '../../../config/mapboxConfig';
import { LocationContext } from '../../../../App';
import MapStyleSelector from '../../../shared/components/mapStyle';
import { useMapViewModel } from '../mapViewModel';
import { useHikeViewModel } from '../../hike/hikeViewModel';
import { calculateDistance } from '../../../utils/mapHelper';
import { getUserById } from '../../../data/remote/repositories/userRepository';
import { getCurrentUserId } from '../../../utils/authHelper';
import DateTimePicker from '@react-native-community/datetimepicker';

Mapbox.setAccessToken(MAPBOX_ACCESS_TOKEN);

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const CARD_HORIZONTAL_PADDING = 16;
const ITEM_WIDTH = SCREEN_WIDTH - CARD_HORIZONTAL_PADDING * 2;
const PANEL_HEIGHT = 200;

const MapScreen = () => {
  const navigation = useNavigation();
  const { currentLocation, hasLocationPermission, refreshLocation } = useContext(LocationContext);
  const {
    hikes,
    fetchHikesForMap,
    convertTrackingSegmentsToGeoJSON,
  } = useMapViewModel();
  const { fetchScheduleById, createSchedule } = useHikeViewModel();

  const [selectedStyle, setSelectedStyle] = useState(MapStyles.OUTDOORS);
  const [showStyleSelector, setShowStyleSelector] = useState(false);
  const [resetCounter, setResetCounter] = useState(0);
  const [mapCenter, setMapCenter] = useState(null);
  const [selectedHikeId, setSelectedHikeId] = useState(null);
  const [showHikeModal, setShowHikeModal] = useState(false);
  const [showScheduleModal, setShowScheduleModal] = useState(false);
  const [userCache, setUserCache] = useState(new Map());
  const [scheduleCache, setScheduleCache] = useState(new Map());
  const [scheduleActiveTab, setScheduleActiveTab] = useState('overview');
  const [isScheduleLater, setIsScheduleLater] = useState(false);
  const [scheduledDate, setScheduledDate] = useState(new Date());
  const [reminderTime, setReminderTime] = useState('none');
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showTimePicker, setShowTimePicker] = useState(false);
  const [showReminderPicker, setShowReminderPicker] = useState(false);

  const cameraRef = useRef(null);
  const mapRef = useRef(null);
  const lastBoundsRef = useRef(null);
  const panelTranslateY = useRef(new Animated.Value(PANEL_HEIGHT)).current;

  const getCenterPoint = useCallback(() => {
    if (mapCenter) {
      return { latitude: mapCenter[1], longitude: mapCenter[0] };
    }
    if (currentLocation) {
      return currentLocation;
    }
    return null;
  }, [mapCenter, currentLocation]);

  const getHikeDistance = useCallback((hike) => {
    const center = getCenterPoint();
    if (!center || !hike.trackingSegments || hike.trackingSegments.length === 0) {
      return Infinity;
    }

    const firstPoint = hike.trackingSegments[0];
    let lat, lng;
    
    if (Array.isArray(firstPoint)) {
      lng = firstPoint[0];
      lat = firstPoint[1];
    } else {
      lat = firstPoint.latitude || firstPoint.lat;
      lng = firstPoint.longitude || firstPoint.lng;
    }

    if (typeof lat !== 'number' || typeof lng !== 'number') {
      return Infinity;
    }

    return calculateDistance(center, { latitude: lat, longitude: lng });
  }, [getCenterPoint]);

  const hikesForDisplay = useMemo(() => {
    if (!hikes || hikes.length === 0) return [];
    return hikes
      .map(hike => ({
        ...hike,
        distanceFromCenter: getHikeDistance(hike),
      }))
      .filter(hike => hike.distanceFromCenter !== Infinity);
  }, [hikes, getHikeDistance, mapCenter, currentLocation]);

  const selectedHikeIndex = useMemo(() => {
    if (!selectedHikeId) {
      return hikesForDisplay.length > 0 ? 0 : -1;
    }
    const idx = hikesForDisplay.findIndex(h => h.id === selectedHikeId);
    if (idx === -1) {
      return hikesForDisplay.length > 0 ? 0 : -1;
    }
    return idx;
  }, [selectedHikeId, hikesForDisplay]);

  const selectedHike = useMemo(() => (
    selectedHikeIndex >= 0 ? hikesForDisplay[selectedHikeIndex] : null
  ), [selectedHikeIndex, hikesForDisplay]);

  const handleHikeSelection = useCallback((hike) => {
    if (!hike) return;
    setSelectedHikeId(hike.id);
    setShowHikeModal(true);
  }, []);

  useEffect(() => {
    if (hikesForDisplay.length > 0 && !selectedHikeId) {
      handleHikeSelection(hikesForDisplay[0]);
    }
  }, [hikesForDisplay, selectedHikeId, handleHikeSelection]);

  useEffect(() => {
    if (selectedHikeId && selectedHikeIndex === -1 && hikesForDisplay.length > 0) {
      handleHikeSelection(hikesForDisplay[0]);
    }
  }, [selectedHikeId, selectedHikeIndex, hikesForDisplay, handleHikeSelection]);

  useEffect(() => {
    fetchHikesForMap();
  }, [fetchHikesForMap]);

  useEffect(() => {
    const toValue = showHikeModal && hikesForDisplay.length > 0 ? 0 : PANEL_HEIGHT;
    Animated.timing(panelTranslateY, {
      toValue,
      duration: 240,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [showHikeModal, hikesForDisplay.length, panelTranslateY]);

  useEffect(() => {
    const subscription = DeviceEventEmitter.addListener('RESET_MAP_SCREEN', () => {
      setResetCounter(prev => prev + 1);
      fetchHikesForMap();
    });

    return () => subscription.remove();
  }, [fetchHikesForMap]);

  useEffect(() => {
    if (currentLocation) {
      const centerCoord = [currentLocation.longitude, currentLocation.latitude];
      setMapCenter(centerCoord);
      if (cameraRef.current) {
        cameraRef.current.setCamera({
          centerCoordinate: centerCoord,
          zoomLevel: 16,
          animationDuration: 1000,
          animationMode: 'flyTo',
        });
      }
    }
  }, [currentLocation]);

  const handleCameraChanged = useCallback((state) => {
    if (state?.properties?.centerCoordinate) {
      const center = state.properties.centerCoordinate;
      if (Array.isArray(center) && center.length >= 2) {
        setMapCenter(center);
        return;
      }
    }
    if (cameraRef.current) {
      try {
        cameraRef.current.getCamera().then((camera) => {
          if (camera?.centerCoordinate && Array.isArray(camera.centerCoordinate) && camera.centerCoordinate.length >= 2) {
            setMapCenter(camera.centerCoordinate);
          }
        }).catch(() => {});
      } catch (error) {
      }
    }
  }, []);

  const handleDidFinishLoadingMap = useCallback(() => {
    if (cameraRef.current) {
      try {
        cameraRef.current.getCamera().then((camera) => {
          if (camera?.centerCoordinate && Array.isArray(camera.centerCoordinate) && camera.centerCoordinate.length >= 2) {
            const center = camera.centerCoordinate;
            setMapCenter(center);
          }
        }).catch(() => {
        });
      } catch (error) {
      }
    }
  }, []);

  const handleRegionDidChange = useCallback(async (feature) => {
    if (feature?.geometry?.coordinates) {
      const center = feature.geometry.coordinates;
      if (Array.isArray(center) && center.length >= 2) {
        setMapCenter(center);
      }
    }

    const now = Date.now();
    const lastRefresh = lastBoundsRef.current?.lastRefresh || 0;
    
    if (now - lastRefresh < 5000) {
      return;
    }

    lastBoundsRef.current = { lastRefresh: now };
    await fetchHikesForMap();
  }, [fetchHikesForMap]);

  const centerOnUser = async () => {
    if (hasLocationPermission) {
      await refreshLocation();
      if (currentLocation && cameraRef.current) {
        const centerCoord = [currentLocation.longitude, currentLocation.latitude];
        setMapCenter(centerCoord);
        cameraRef.current.setCamera({
          centerCoordinate: centerCoord,
          zoomLevel: 16,
          animationDuration: 1000,
          animationMode: 'flyTo',
        });
      }
    }
  };

  const formatDistance = (distanceKm) => {
    if (distanceKm == null || !Number.isFinite(distanceKm)) return '--';
    const rounded = Math.round(distanceKm * 1000);
    if (rounded >= 1000) {
      return `${(rounded / 1000).toFixed(1)} km`;
    }
    return `${rounded} m`;
  };

  const formatDuration = (duration) => {
    if (!duration) return '--';
    if (typeof duration === 'string') {
      return duration;
    }
    return '--';
  };

  const parseDurationToMinutes = (duration) => {
    if (!duration) return 0;
    if (typeof duration === 'number') {
      return duration;
    }
    if (typeof duration === 'string') {
      const parts = duration.split(':');
      if (parts.length === 3) {
        const hours = parseInt(parts[0], 10) || 0;
        const minutes = parseInt(parts[1], 10) || 0;
        const seconds = parseInt(parts[2], 10) || 0;
        return hours * 60 + minutes + Math.round(seconds / 60);
      }
    }
    return 0;
  };

  const formatDurationMinutes = (minutes) => {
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

  const reminderOptions = [
    { label: 'No reminder', value: 'none' },
    { label: 'At time of event', value: '0m' },
    { label: '10 minutes before', value: '10m' },
    { label: '15 minutes before', value: '15m' },
    { label: '30 minutes before', value: '30m' },
    { label: '1 hour before', value: '1h' },
    { label: '2 hours before', value: '2h' },
  ];

  const handleScheduleModeChange = (scheduleLater) => {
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

  const getReminderLabel = (value) => {
    return reminderOptions.find(opt => opt.value === value)?.label || 'No reminder';
  };

  const reverseGeocodeLocation = async (latitude, longitude) => {
    try {
      const reverseGeocodeUrl =
        `https://api.mapbox.com/search/geocode/v6/reverse?` +
        `longitude=${longitude}&latitude=${latitude}&` +
        `access_token=${MAPBOX_ACCESS_TOKEN}`;

      const response = await fetch(reverseGeocodeUrl);
      const data = await response.json();

      if (data.features?.length > 0) {
        const feature = data.features[0];
        const fullAddress =
          feature.properties?.full_address ||
          feature.properties?.place_formatted ||
          feature.properties?.name ||
          '';
        return fullAddress.replace(/,?\s*\d{4,6}\s*,?\s*/g, ', ').replace(/,\s*,/g, ',').trim();
      }
      return null;
    } catch (error) {
      return null;
    }
  };

  const handleSaveSchedule = async () => {
    if (!selectedHike) {
      Alert.alert('Error', 'No hike selected');
      return;
    }
    
    try {
      if (!selectedHike.trackingSegments || selectedHike.trackingSegments.length === 0) {
        Alert.alert('Error', 'No tracking data available');
        return;
      }

      let firstPoint, lastPoint;

      const firstItem = selectedHike.trackingSegments[0];
      const lastItem = selectedHike.trackingSegments[selectedHike.trackingSegments.length - 1];

      if (Array.isArray(firstItem) && firstItem.length > 0 && Array.isArray(firstItem[0])) {
        firstPoint = firstItem[0];
        lastPoint = lastItem[lastItem.length - 1];
      } else if (Array.isArray(firstItem) && firstItem.length >= 2 && typeof firstItem[0] === 'number') {
        firstPoint = firstItem;
        lastPoint = lastItem;
      } else if (firstItem && typeof firstItem === 'object') {
        firstPoint = firstItem;
        lastPoint = lastItem;
      } else {
        Alert.alert('Error', 'Invalid tracking data format');
        return;
      }

      let startPoint, destinationPoint;

      if (Array.isArray(firstPoint) && firstPoint.length >= 2) {
        startPoint = {
          name: 'Start',
          longitude: firstPoint[0],
          latitude: firstPoint[1],
        };
      } else if (firstPoint && typeof firstPoint === 'object') {
        startPoint = {
          name: 'Start',
          longitude: firstPoint.longitude || firstPoint.lng || 0,
          latitude: firstPoint.latitude || firstPoint.lat || 0,
        };
      } else {
        Alert.alert('Error', 'Unable to determine start point');
        return;
      }

      if (Array.isArray(lastPoint) && lastPoint.length >= 2) {
        destinationPoint = {
          name: 'Destination',
          longitude: lastPoint[0],
          latitude: lastPoint[1],
        };
      } else if (lastPoint && typeof lastPoint === 'object') {
        destinationPoint = {
          name: 'Destination',
          longitude: lastPoint.longitude || lastPoint.lng || 0,
          latitude: lastPoint.latitude || lastPoint.lat || 0,
        };
      } else {
        Alert.alert('Error', 'Unable to determine destination point');
        return;
      }

      if (!startPoint.longitude || !startPoint.latitude || !destinationPoint.longitude || !destinationPoint.latitude ||
          typeof startPoint.longitude !== 'number' || typeof startPoint.latitude !== 'number' ||
          typeof destinationPoint.longitude !== 'number' || typeof destinationPoint.latitude !== 'number') {
        Alert.alert('Error', 'Invalid coordinates');
        return;
      }
      
      const [startName, destName] = await Promise.all([
        reverseGeocodeLocation(startPoint.latitude, startPoint.longitude),
        reverseGeocodeLocation(destinationPoint.latitude, destinationPoint.longitude),
      ]);

      startPoint.name = startName || `Start (${startPoint.latitude.toFixed(4)}, ${startPoint.longitude.toFixed(4)})`;
      destinationPoint.name = destName || `Destination (${destinationPoint.latitude.toFixed(4)}, ${destinationPoint.longitude.toFixed(4)})`;

      let parkingLocation = null;
      if (selectedHike.scheduleId) {
        const schedule = scheduleCache.get(selectedHike.scheduleId);
        if (schedule && schedule.parkingLocation && 
            schedule.parkingLocation.latitude && schedule.parkingLocation.longitude &&
            schedule.parkingLocation.latitude !== 0 && schedule.parkingLocation.longitude !== 0) {
          parkingLocation = {
            name: schedule.parkingLocation.name || '',
            latitude: schedule.parkingLocation.latitude,
            longitude: schedule.parkingLocation.longitude,
          };
        }
      }
      
      const scheduleData = {
        startPoint,
        destinationPoint,
        distance: selectedHike.distance || 0,
        duration: parseDurationToMinutes(selectedHike.duration),
        scheduledDate: isScheduleLater ? scheduledDate : new Date(),
        reminderTime: reminderTime,
        parkingLocation: parkingLocation,
      };

      const result = await createSchedule(scheduleData);
      
      if (result && result.success) {
        Alert.alert('Success', 'Schedule saved successfully!');
        setScheduledDate(new Date());
        setReminderTime('none');
        setScheduleActiveTab('overview');
        setIsScheduleLater(false);
        setShowScheduleModal(false);
        DeviceEventEmitter.emit('SCHEDULE_CREATED');
      }
    } catch (error) {
      Alert.alert('Error', error.message || 'Failed to save schedule');
    }
  };

  const getRouteDetails = () => {
    if (!selectedHike) return null;
    return {
      distance: selectedHike.distance || 0,
      duration: typeof selectedHike.duration === 'string' ? 0 : (selectedHike.duration || 0),
    };
  };

  const initialCoordinate = useMemo(() => {
    if (currentLocation) {
      return [currentLocation.longitude, currentLocation.latitude];
    }
    return null;
  }, [currentLocation]);

  useEffect(() => {
    const fetchUsers = async () => {
      const userIds = [...new Set(hikesForDisplay.map(h => h.userId).filter(Boolean))];
      
      if (userIds.length === 0) return;

      const missingUserIds = [];
      userIds.forEach(id => {
        if (!userCache.has(id)) {
          missingUserIds.push(id);
        }
      });
      
      if (missingUserIds.length === 0) return;

      const userPromises = missingUserIds.map(async (userId) => {
        try {
          const user = await getUserById(userId);
          return { userId, user };
        } catch (error) {
          return { userId, user: null };
        }
      });

      const results = await Promise.all(userPromises);
      setUserCache(prevCache => {
        const newCache = new Map(prevCache);
        results.forEach(({ userId, user }) => {
          newCache.set(userId, user);
        });
        return newCache;
      });
    };

    if (hikesForDisplay.length > 0) {
      fetchUsers();
    }
  }, [hikesForDisplay, userCache]);

  useEffect(() => {
    const fetchSchedules = async () => {
      const hikesWithSchedule = hikesForDisplay.filter(h => h.scheduleId && !scheduleCache.has(h.scheduleId));
      
      if (hikesWithSchedule.length === 0) return;

      const schedulePromises = hikesWithSchedule.map(async (hike) => {
        try {
          const schedule = await fetchScheduleById(hike.scheduleId);
          return { scheduleId: hike.scheduleId, schedule };
        } catch (error) {
          return { scheduleId: hike.scheduleId, schedule: null };
        }
      });

      const results = await Promise.all(schedulePromises);
      setScheduleCache(prevCache => {
        const newCache = new Map(prevCache);
        results.forEach(({ scheduleId, schedule }) => {
          if (schedule) {
            newCache.set(scheduleId, schedule);
          }
        });
        return newCache;
      });
    };

    if (hikesForDisplay.length > 0) {
      fetchSchedules();
    }
  }, [hikesForDisplay, scheduleCache, fetchScheduleById]);

  const handleMapPress = useCallback((feature) => {
    const isHikeLine = feature?.properties?.hikeId || 
                       feature?.id?.startsWith('hike-') ||
                       feature?.sourceID?.includes('hike-source');
    
    if (!isHikeLine) {
      setShowHikeModal(false);
    }
  }, []);

  const renderHikeCard = ({ item }) => {
    const user = userCache.get(item.userId);
    const currentUserId = getCurrentUserId();
    const isCurrentUser = item.userId === currentUserId;
    const likesCount = item.likes?.length || 0;
    const commentsCount = item.comments?.length || 0;
    const gallery = item.gallery || [];
    const hasGallery = gallery.length > 0;

    return (
      <TouchableOpacity
        style={styles.hikeCard}
        activeOpacity={0.9}
        onPress={() => navigation.navigate('PostDetail', { hike: item })}
      >
        <View style={styles.hikeCardRow}>
          <View style={styles.hikeCardImageContainer}>
            {item.coverImage ? (
              <Image source={{ uri: item.coverImage }} style={styles.hikeCardImage} />
            ) : (
              <View style={styles.hikeCardImagePlaceholder}>
                <Icon name="image-outline" size={24} color="#9CA3AF" />
              </View>
            )}
            {hasGallery && (
              <View style={styles.galleryBadge}>
                <Icon name="images-outline" size={12} color="#FFFFFF" />
                <Text style={styles.galleryBadgeText}>{gallery.length}</Text>
              </View>
            )}
          </View>

          <View style={styles.hikeCardInfo}>
            <View style={styles.hikeCardTitleRow}>
              <Text style={styles.hikeCardTitle} numberOfLines={2}>
                {item.title || 'Untitled Hike'}
              </Text>
              <TouchableOpacity 
                style={styles.scheduleButton}
                onPress={(e) => {
                  e.stopPropagation();
                  setShowScheduleModal(true);
                }}
              >
                <Text style={styles.scheduleButtonText}>Schedule</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.hikeCardSecondRow}>
              {item.distanceFromCenter !== Infinity && (
                <View style={styles.hikeCardDistanceFromCenter}>
                  <Icon name="navigate-outline" size={11} color="#6B7280" />
                  <Text style={styles.hikeCardLocationText}>
                    {formatDistance(item.distanceFromCenter)}
                  </Text>
                </View>
              )}
              <View style={styles.hikeCardSocialStats}>
                <View style={styles.hikeCardSocialStat}>
                  <Icon name="heart-outline" size={14} color="#111827" />
                  <Text style={styles.hikeCardSocialStatText}>{likesCount}</Text>
                </View>
                <View style={styles.hikeCardSocialStat}>
                  <Icon name="chatbubble-outline" size={14} color="#111827" />
                  <Text style={styles.hikeCardSocialStatText}>{commentsCount}</Text>
                </View>
              </View>
              {user && (
                <View style={styles.hikeCardUserRight}>
                  {user.photoUrl ? (
                    <Image source={{ uri: user.photoUrl }} style={styles.userAvatar} />
                  ) : (
                    <View style={styles.userAvatarPlaceholder}>
                      <Text style={styles.userAvatarText}>
                        {(user.displayName || user.username || 'U').charAt(0).toUpperCase()}
                      </Text>
                    </View>
                  )}
                  <Text style={styles.userName} numberOfLines={1}>
                    {user.displayName || user.username || 'Unknown User'}
                    {isCurrentUser && <Text style={styles.userMeLabel}> (Me)</Text>}
                  </Text>
                </View>
              )}
            </View>

            <View style={styles.hikeCardMetrics}>
              <View style={styles.hikeCardMetric}>
                <Icon name="walk-outline" size={12} color="#111827" />
                <Text style={styles.hikeCardMetricText}>
                  {formatDistance(item.distance)}
                </Text>
              </View>
              <View style={styles.hikeCardMetric}>
                <Icon name="time-outline" size={12} color="#111827" />
                <Text style={styles.hikeCardMetricText}>
                  {formatDuration(item.duration)}
                </Text>
              </View>
              {item.difficulty && (
                <View style={styles.hikeCardMetric}>
                  <Icon name="flag-outline" size={12} color="#111827" />
                  <Text style={styles.hikeCardMetricText}>{item.difficulty}</Text>
                </View>
              )}
            </View>

            {(() => {
              const schedule = item.scheduleId ? scheduleCache.get(item.scheduleId) : null;
              const parkingLocation = schedule?.parkingLocation;
              
              let parkingText = 'No parking location';
              
              if (item.scheduleId) {
                if (parkingLocation && parkingLocation.name) {
                  parkingText = parkingLocation.name;
                } else {
                  parkingText = 'None';
                }
              }
              
              return (
                <View style={styles.hikeCardLocation}>
                  <Icon name="car-outline" size={11} color="#6B7280" />
                  <Text style={styles.hikeCardLocationText} numberOfLines={1}>
                    {parkingText}
                  </Text>
                </View>
              );
            })()}
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.container}>
      <StatusBar
        barStyle="light-content"
        backgroundColor="transparent"
        translucent={true}
      />

      <View style={styles.mapContainer}>
        <MapView
          ref={mapRef}
          key={resetCounter}
          style={styles.map}
          styleURL={selectedStyle}
          compassEnabled={false}
          scaleBarEnabled={false}
          logoEnabled={false}
          attributionEnabled={false}
          onDidFinishLoadingMap={handleDidFinishLoadingMap}
          onRegionDidChange={handleRegionDidChange}
          onCameraChanged={handleCameraChanged}
          onPress={handleMapPress}
        >
          <Camera
            ref={cameraRef}
            zoomLevel={16}
            {...(initialCoordinate && {
              centerCoordinate: initialCoordinate,
              animationMode: 'flyTo',
              animationDuration: 1000,
            })}
          />

          {hasLocationPermission && (
            <LocationPuck
              puckBearingEnabled={true}
              puckBearing="heading"
              pulsing={{
                isEnabled: true,
                color: '#4A90E2',
                radius: 50,
              }}
            />
          )}

          {hikesForDisplay.map((hike) => {
            const geoJSON = convertTrackingSegmentsToGeoJSON(hike.trackingSegments);
            if (!geoJSON) {
              return null;
            }

            const geoJSONWithId = {
              ...geoJSON,
              properties: {
                ...geoJSON.properties,
                hikeId: hike.id,
              },
            };

            const isSelected = selectedHike ? hike.id === selectedHike.id : false;
            const lineColor = isSelected ? '#2563EB' : '#93C5FD';
            const lineWidth = isSelected ? 7 : 5;
            const lineOpacity = isSelected ? 0.9 : 0.5;

            return (
              <ShapeSource
                key={`hike-${hike.id}`}
                id={`hike-source-${hike.id}`}
                shape={geoJSONWithId}
                onPress={() => handleHikeSelection(hike)}
              >
                <LineLayer
                  id={`hike-layer-${hike.id}`}
                  style={{
                    lineColor,
                    lineWidth,
                    lineCap: 'round',
                    lineJoin: 'round',
                    lineOpacity,
                    lineSortKey: isSelected ? 5 : 1,
                  }}
                />
              </ShapeSource>
            );
          })}

          {selectedHike && showHikeModal && (() => {
            const schedule = selectedHike.scheduleId ? scheduleCache.get(selectedHike.scheduleId) : null;
            const parkingLocation = schedule?.parkingLocation;
            
            if (!parkingLocation || !parkingLocation.latitude || !parkingLocation.longitude) {
              return null;
            }

            const parkingLat = typeof parkingLocation.latitude === 'number' 
              ? parkingLocation.latitude 
              : parseFloat(parkingLocation.latitude);
            const parkingLng = typeof parkingLocation.longitude === 'number'
              ? parkingLocation.longitude
              : parseFloat(parkingLocation.longitude);

            if (isNaN(parkingLat) || isNaN(parkingLng)) {
              return null;
            }

            return (
              <MarkerView
                key={`parking-${selectedHike.id}-${selectedStyle}`}
                id={`parking-marker-${selectedHike.id}`}
                coordinate={[parkingLng, parkingLat]}
                anchor={{ x: 0.5, y: 0.5 }}
              >
                <View style={styles.parkingMarker}>
                  <Text style={styles.parkingMarkerText}>P</Text>
                </View>
              </MarkerView>
            );
          })()}

          {selectedHike && showHikeModal && (() => {
            try {
              if (!selectedHike.trackingSegments || selectedHike.trackingSegments.length === 0) {
                return null;
              }

              let firstPoint, lastPoint;

              const firstItem = selectedHike.trackingSegments[0];
              const lastItem = selectedHike.trackingSegments[selectedHike.trackingSegments.length - 1];

              if (Array.isArray(firstItem) && firstItem.length > 0 && Array.isArray(firstItem[0])) {
                firstPoint = firstItem[0];
                lastPoint = lastItem[lastItem.length - 1];
              } else if (Array.isArray(firstItem) && firstItem.length >= 2 && typeof firstItem[0] === 'number') {
                firstPoint = firstItem;
                lastPoint = lastItem;
              } else if (firstItem && typeof firstItem === 'object') {
                firstPoint = firstItem;
                lastPoint = lastItem;
              } else {
                return null;
              }

              let startPoint, endPoint;

              if (Array.isArray(firstPoint) && firstPoint.length >= 2) {
                startPoint = { longitude: firstPoint[0], latitude: firstPoint[1] };
              } else if (firstPoint && typeof firstPoint === 'object') {
                startPoint = {
                  longitude: firstPoint.longitude || firstPoint.lng,
                  latitude: firstPoint.latitude || firstPoint.lat,
                };
              } else {
                return null;
              }

              if (Array.isArray(lastPoint) && lastPoint.length >= 2) {
                endPoint = { longitude: lastPoint[0], latitude: lastPoint[1] };
              } else if (lastPoint && typeof lastPoint === 'object') {
                endPoint = {
                  longitude: lastPoint.longitude || lastPoint.lng,
                  latitude: lastPoint.latitude || lastPoint.lat,
                };
              } else {
                return null;
              }

              if (!startPoint.longitude || !startPoint.latitude || !endPoint.longitude || !endPoint.latitude ||
                  typeof startPoint.longitude !== 'number' || typeof startPoint.latitude !== 'number' ||
                  typeof endPoint.longitude !== 'number' || typeof endPoint.latitude !== 'number') {
                return null;
              }

              return (
                <>
                  <MarkerView
                    key={`start-marker-${selectedHike.id}-${selectedStyle}`}
                    id={`start-marker-${selectedHike.id}`}
                    coordinate={[startPoint.longitude, startPoint.latitude]}
                    anchor={{ x: 0.5, y: 0.5 }}
                  >
                    <View style={styles.startMarkerDot} />
                  </MarkerView>
                  <MarkerView
                    key={`destination-marker-${selectedHike.id}-${selectedStyle}`}
                    id={`destination-marker-${selectedHike.id}`}
                    coordinate={[endPoint.longitude, endPoint.latitude]}
                    anchor={{ x: 0.5, y: 1.0 }}
                  >
                    <View style={styles.markerPin}>
                      <Icon name="location" size={30} color="#EF4444" />
                    </View>
                  </MarkerView>
                </>
              );
            } catch (error) {
              return null;
            }
          })()}
        </MapView>

        <TouchableOpacity
          style={styles.styleButton}
          onPress={() => setShowStyleSelector(true)}
          activeOpacity={0.8}
        >
          <Icon name="layers" size={24} color="#000000" />
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.locationButton}
          onPress={centerOnUser}
          activeOpacity={0.8}
        >
          <Icon name="locate" size={24} color="#000000" />
        </TouchableOpacity>
      </View>

      <MapStyleSelector
        visible={showStyleSelector}
        selectedStyle={selectedStyle}
        onSelect={setSelectedStyle}
        onClose={() => setShowStyleSelector(false)}
      />

      <Modal
        visible={showScheduleModal}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setShowScheduleModal(false)}
      >
        <View style={styles.scheduleModalOverlay}>
          <View style={styles.scheduleModalContent}>
            <View style={styles.scheduleTabBar}>
              <View style={styles.scheduleTabContainer}>
                <TouchableOpacity
                  style={styles.scheduleTab}
                  onPress={() => setScheduleActiveTab('overview')}
                >
                  <Text
                    style={[
                      styles.scheduleTabText,
                      scheduleActiveTab === 'overview' && styles.scheduleTabTextActive,
                    ]}
                  >
                    Overview
                  </Text>
                  {scheduleActiveTab === 'overview' && (
                    <View style={styles.scheduleTabUnderline} />
                  )}
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.scheduleTab}
                  onPress={() => setScheduleActiveTab('schedule')}
                >
                  <Text
                    style={[
                      styles.scheduleTabText,
                      scheduleActiveTab === 'schedule' && styles.scheduleTabTextActive,
                    ]}
                  >
                    Schedule
                  </Text>
                  {scheduleActiveTab === 'schedule' && (
                    <View style={styles.scheduleTabUnderline} />
                  )}
                </TouchableOpacity>
              </View>

              <TouchableOpacity
                onPress={() => setShowScheduleModal(false)}
                style={styles.scheduleCloseButton}
              >
                <Icon name="close" size={22} color="#000000" />
              </TouchableOpacity>
            </View>

            <ScrollView
              style={styles.scheduleContent}
              showsVerticalScrollIndicator={false}
            >
              {scheduleActiveTab === 'overview' && selectedHike && (
                <View style={styles.scheduleTabContent}>
                  <View style={styles.scheduleOverviewContainer}>
                    <View style={styles.scheduleOverviewCard}>
                      <Icon name="footsteps-outline" size={28} color="#000000" />
                      <View style={styles.scheduleOverviewCardContent}>
                        <Text style={styles.scheduleOverviewCardLabel}>Distance</Text>
                        <Text style={styles.scheduleOverviewCardValue}>
                          {formatDistance(selectedHike.distance)}
                        </Text>
                      </View>
                    </View>

                    <View style={styles.scheduleOverviewCard}>
                      <Icon name="time-outline" size={28} color="#000000" />
                      <View style={styles.scheduleOverviewCardContent}>
                        <Text style={styles.scheduleOverviewCardLabel}>Duration</Text>
                        <Text style={styles.scheduleOverviewCardValue}>
                          {formatDuration(selectedHike.duration)}
                        </Text>
                      </View>
                    </View>
                  </View>
                </View>
              )}

              {scheduleActiveTab === 'schedule' && (
                <View style={styles.scheduleTabContent}>
                  <View style={styles.scheduleModeSelector}>
                    <TouchableOpacity
                      style={[
                        styles.scheduleModeButton,
                        !isScheduleLater && styles.scheduleModeButtonActive,
                      ]}
                      onPress={() => handleScheduleModeChange(false)}
                    >
                      <Text
                        style={[
                          styles.scheduleModeButtonText,
                          !isScheduleLater && styles.scheduleModeButtonTextActive,
                        ]}
                      >
                        Now
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[
                        styles.scheduleModeButton,
                        isScheduleLater && styles.scheduleModeButtonActive,
                      ]}
                      onPress={() => handleScheduleModeChange(true)}
                    >
                      <Text
                        style={[
                          styles.scheduleModeButtonText,
                          isScheduleLater && styles.scheduleModeButtonTextActive,
                        ]}
                      >
                        Later
                      </Text>
                    </TouchableOpacity>
                  </View>

                  <View style={styles.scheduleDateTimeRow}>
                    <TouchableOpacity
                      style={[
                        styles.scheduleDateTimeCard,
                        !isScheduleLater && styles.scheduleDateTimeCardDisabled,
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
                          styles.scheduleDateTimeValue,
                          !isScheduleLater && styles.scheduleDateTimeValueDisabled,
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
                        styles.scheduleDateTimeCard,
                        !isScheduleLater && styles.scheduleDateTimeCardDisabled,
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
                          styles.scheduleDateTimeValue,
                          !isScheduleLater && styles.scheduleDateTimeValueDisabled,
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
                      styles.scheduleReminderCard,
                      !isScheduleLater && styles.scheduleReminderCardDisabled,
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
                        styles.scheduleReminderValue,
                        !isScheduleLater && styles.scheduleReminderValueDisabled,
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
            </ScrollView>

            <View style={styles.scheduleModalFooter}>
              <TouchableOpacity
                onPress={handleSaveSchedule}
                style={styles.scheduleSaveButton}
              >
                <Text style={styles.scheduleSaveButtonText}>Save</Text>
              </TouchableOpacity>
            </View>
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
            style={styles.scheduleReminderModalOverlay}
            activeOpacity={1}
            onPress={() => setShowReminderPicker(false)}
          >
            <View style={styles.scheduleReminderPickerContainer}>
              <View style={styles.scheduleReminderPickerHeader}>
                <Text style={styles.scheduleReminderPickerTitle}>Reminder Time</Text>
                <TouchableOpacity onPress={() => setShowReminderPicker(false)}>
                  <Icon name="close" size={22} color="#000000" />
                </TouchableOpacity>
              </View>
              <ScrollView style={styles.scheduleReminderPickerList}>
                {reminderOptions.map(option => (
                  <TouchableOpacity
                    key={option.value}
                    style={[
                      styles.scheduleReminderOption,
                      reminderTime === option.value &&
                        styles.scheduleReminderOptionSelected,
                    ]}
                    onPress={() => {
                      setReminderTime(option.value);
                      setShowReminderPicker(false);
                    }}
                  >
                    <Text
                      style={[
                        styles.scheduleReminderOptionText,
                        reminderTime === option.value &&
                          styles.scheduleReminderOptionTextSelected,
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
      </Modal>

      {selectedHike && (
        <Animated.View
          pointerEvents={showHikeModal ? 'auto' : 'none'}
          style={[
            styles.panelContainer,
            { transform: [{ translateY: panelTranslateY }] },
            !showHikeModal && styles.panelHidden,
          ]}
        >
          <View style={styles.modalContainer}>
            <View key={selectedHike.id} style={styles.cardWrapper}>
              {renderHikeCard({ item: selectedHike, index: selectedHikeIndex >= 0 ? selectedHikeIndex : 0 })}
            </View>
          </View>
        </Animated.View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  mapContainer: {
    flex: 1,
    position: 'relative',
  },
  map: {
    flex: 1,
  },
  panelContainer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingBottom: Platform.select({ ios: 20, android: 16 }),
    paddingTop: 8,
    paddingHorizontal: CARD_HORIZONTAL_PADDING,
    alignItems: 'center',
  },
  panelHidden: {
    opacity: 0,
  },
  styleButton: {
    position: 'absolute',
    top: 50,
    left: 16,
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 4,
  },
  locationButton: {
    position: 'absolute',
    top: 110,
    left: 16,
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 4,
  },
  modalContainer: {
    paddingVertical: 8,
    paddingBottom: 8,
    width: '100%',
    paddingHorizontal: 0,
  },
  hikeCard: {
    width: ITEM_WIDTH,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    overflow: 'hidden',
    padding: 12,
  },
  cardWrapper: {
    width: ITEM_WIDTH,
    alignSelf: 'center',
  },
  hikeCardRow: {
    flex: 1,
    flexDirection: 'row',
    gap: 12,
  },
  hikeCardImageContainer: {
    width: 90,
    height: 140,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: '#F5F5F5',
    position: 'relative',
  },
  hikeCardImage: {
    width: '100%',
    height: '100%',
    backgroundColor: '#F5F5F5',
    resizeMode: 'cover',
  },
  hikeCardImagePlaceholder: {
    width: '100%',
    height: '100%',
    backgroundColor: '#F5F5F5',
    justifyContent: 'center',
    alignItems: 'center',
  },
  galleryBadge: {
    position: 'absolute',
    top: 8,
    right: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    borderRadius: 12,
    paddingHorizontal: 6,
    paddingVertical: 4,
  },
  galleryBadgeText: {
    fontSize: 10,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  hikeCardInfo: {
    flex: 1,
    justifyContent: 'space-between',
    paddingVertical: 0,
  },
  hikeCardTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
    gap: 8,
  },
  hikeCardTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#111827',
    letterSpacing: -0.2,
    lineHeight: 20,
    flex: 1,
    minWidth: 0,
  },
  hikeCardSecondRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
    width: '100%',
    gap: 12,
  },
  hikeCardSocialStats: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flexShrink: 0,
  },
  hikeCardUserRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginLeft: 'auto',
    flexShrink: 0,
  },
  hikeCardSocialStat: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  hikeCardSocialStatText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#111827',
  },
  hikeCardDistanceFromCenter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    flexShrink: 0,
  },
  scheduleButtonText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '600',
  },
  hikeCardLocationText: {
    fontSize: 10,
    color: '#6B7280',
    fontWeight: '400',
  },
  hikeCardLocation: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 4,
  },
  scheduleButton: {
    backgroundColor: '#111827',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
    flexShrink: 0,
  },
  userAvatar: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#F5F5F5',
  },
  userAvatarPlaceholder: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#111827',
    justifyContent: 'center',
    alignItems: 'center',
  },
  userAvatarText: {
    fontSize: 9,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  userName: {
    fontSize: 11,
    color: '#111827',
    fontWeight: '500',
    flex: 1,
  },
  userMeLabel: {
    fontSize: 11,
    color: '#6B7280',
    fontWeight: '400',
  },
  hikeCardMetrics: {
    flexDirection: 'row',
    flexWrap: 'nowrap',
    gap: 8,
    marginBottom: 6,
  },
  hikeCardMetric: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#EEF2FF',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
  },
  hikeCardMetricText: {
    fontSize: 11,
    color: '#1F2937',
    fontWeight: '600',
  },
  parkingMarker: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#3B82F6',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: '#FFFFFF',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 5,
  },
  parkingMarkerText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: -0.5,
  },
  markerPin: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  startMarkerDot: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#4A90E2',
    borderWidth: 3,
    borderColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 3,
    elevation: 4,
  },
  scheduleModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  scheduleModalContent: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    width: '100%',
    maxWidth: 400,
    maxHeight: '80%',
    overflow: 'hidden',
  },
  scheduleTabBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  scheduleTabContainer: {
    flexDirection: 'row',
    gap: 20,
  },
  scheduleTab: {
    paddingVertical: 8,
    paddingHorizontal: 4,
    position: 'relative',
  },
  scheduleTabText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#9CA3AF',
    letterSpacing: -0.3,
  },
  scheduleTabTextActive: {
    color: '#000000',
    fontWeight: '600',
  },
  scheduleTabUnderline: {
    position: 'absolute',
    bottom: -12,
    left: 0,
    right: 0,
    height: 2,
    backgroundColor: '#000000',
  },
  scheduleCloseButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  scheduleContent: {
    maxHeight: 400,
    paddingHorizontal: 20,
    paddingBottom: 12,
  },
  scheduleTabContent: {
    paddingTop: 20,
    gap: 10,
  },
  scheduleOverviewContainer: {
    gap: 10,
  },
  scheduleOverviewCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: '#FAFAFA',
    borderRadius: 12,
    padding: 18,
  },
  scheduleOverviewCardContent: {
    flex: 1,
  },
  scheduleOverviewCardLabel: {
    fontSize: 12,
    fontWeight: '500',
    color: '#6B7280',
    marginBottom: 4,
    letterSpacing: -0.2,
  },
  scheduleOverviewCardValue: {
    fontSize: 18,
    fontWeight: '700',
    color: '#000000',
    letterSpacing: -0.5,
  },
  scheduleModeSelector: {
    flexDirection: 'row',
    backgroundColor: '#F3F4F6',
    borderRadius: 10,
    padding: 3,
    marginBottom: 15,
  },
  scheduleModeButton: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scheduleModeButtonActive: {
    backgroundColor: '#000000',
  },
  scheduleModeButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#6B7280',
    letterSpacing: -0.2,
  },
  scheduleModeButtonTextActive: {
    color: '#FFFFFF',
  },
  scheduleDateTimeRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 15,
  },
  scheduleDateTimeCard: {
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
  scheduleDateTimeCardDisabled: {
    opacity: 0.4,
  },
  scheduleDateTimeValue: {
    fontSize: 13,
    fontWeight: '600',
    color: '#000000',
    letterSpacing: -0.2,
  },
  scheduleDateTimeValueDisabled: {
    color: '#9CA3AF',
  },
  scheduleReminderCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#FAFAFA',
    borderRadius: 10,
    paddingVertical: 16,
    paddingHorizontal: 16,
  },
  scheduleReminderCardDisabled: {
    opacity: 0.4,
  },
  scheduleReminderValue: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    color: '#000000',
    letterSpacing: -0.2,
  },
  scheduleReminderValueDisabled: {
    color: '#9CA3AF',
  },
  scheduleModalFooter: {
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6',
  },
  scheduleSaveButton: {
    backgroundColor: '#000000',
    paddingVertical: 14,
    borderRadius: 10,
    alignItems: 'center',
  },
  scheduleSaveButtonText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#FFFFFF',
    letterSpacing: -0.2,
  },
  scheduleReminderModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  scheduleReminderPickerContainer: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    width: '100%',
    maxWidth: 400,
    maxHeight: 400,
    overflow: 'hidden',
  },
  scheduleReminderPickerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  scheduleReminderPickerTitle: {
    fontSize: 17,
    fontWeight: '600',
    color: '#000000',
    letterSpacing: -0.4,
  },
  scheduleReminderPickerList: {
    maxHeight: 320,
  },
  scheduleReminderOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#F9FAFB',
  },
  scheduleReminderOptionSelected: {
    backgroundColor: '#F0FDF4',
  },
  scheduleReminderOptionText: {
    fontSize: 15,
    color: '#000000',
    letterSpacing: -0.2,
  },
  scheduleReminderOptionTextSelected: {
    fontWeight: '600',
    color: '#10B981',
  },
});

export default MapScreen;
