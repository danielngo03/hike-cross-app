import React, { useState, useRef, useContext, useEffect, useCallback } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, StatusBar, Alert, DeviceEventEmitter } from 'react-native';
import Icon from 'react-native-vector-icons/Ionicons';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import Mapbox, { Camera, MapView, LocationPuck, MarkerView, ShapeSource, LineLayer } from '@rnmapbox/maps';
import { MapStyles, MAPBOX_ACCESS_TOKEN } from '../../../config/mapboxConfig';
import { LocationContext, NetworkToastContext } from '../../../../App';
import MapStyleSelector from '../../../shared/components/mapStyle';
import RecordControl from '../../../shared/components/recordControl';
import SearchRouteModal from '../../../shared/components/searchRoute';
import HikeScheduleModal from '../../../shared/components/hikeSchedule';
import { useHikeViewModel } from '../hikeViewModel';
import {
  calculateDistance,
  formatDuration,
  calculateZoomLevel,
  calculateRouteBounds,
} from '../../../utils/mapHelper';
import { getCurrentUserId } from '../../../utils/authHelper';
import { isOnline } from '../../../utils/networkHelper';
import Toast from 'react-native-toast-message';

Mapbox.setAccessToken(MAPBOX_ACCESS_TOKEN);

const RecordScreen = ({ route }) => {
  const navigation = useNavigation();
  const { currentLocation, hasLocationPermission, refreshLocation } = useContext(LocationContext);
  const { setSuppressNetworkToast } = useContext(NetworkToastContext);
  const { createSchedule, getSchedulesByStatus } = useHikeViewModel();

  const [selectedStyle, setSelectedStyle] = useState(MapStyles.OUTDOORS);
  const [showStyleSelector, setShowStyleSelector] = useState(false);
  const [showSearchModal, setShowSearchModal] = useState(false);
  const [showScheduleModal, setShowScheduleModal] = useState(false);
  const [searchCompactMode, setSearchCompactMode] = useState(false);
  const [upcomingSchedulesCount, setUpcomingSchedulesCount] = useState(0);
  const [parkingModeEnabled, setParkingModeEnabled] = useState(false);
  const [lastTapTime, setLastTapTime] = useState(0);
  const [startPoint, setStartPoint] = useState(null);
  const [destinationPoint, setDestinationPoint] = useState(null);
  const [parkingPoint, setParkingPoint] = useState(null);
  const [stableParkingCoords, setStableParkingCoords] = useState(null);
  const [markerVisible, setMarkerVisible] = useState(false);
  const [routeGeometry, setRouteGeometry] = useState(null);
  const [routeDetails, setRouteDetails] = useState(null);
  const [isRecording, setIsRecording] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [distance, setDistance] = useState(0);
  const [duration, setDuration] = useState('00:00:00');
  const [speed, setSpeed] = useState(0);
  const [trackingPath, setTrackingPath] = useState([]);
  const [trackingSegments, setTrackingSegments] = useState([]);
  const [startTime, setStartTime] = useState(null);
  const [elapsedTime, setElapsedTime] = useState(0);
  const [lastPosition, setLastPosition] = useState(null);
  const [lastProcessedLocation, setLastProcessedLocation] = useState(null);
  const [justResumed, setJustResumed] = useState(false);
  const [isNavigationMode, setIsNavigationMode] = useState(false);
  const [followUserLocation, setFollowUserLocation] = useState(false);
  const [remainingDistance, setRemainingDistance] = useState(null);
  const [etaMinutes, setEtaMinutes] = useState(null);
  const [hasAnnouncedArrival, setHasAnnouncedArrival] = useState(false);
  const [currentScheduleId, setCurrentScheduleId] = useState(null);

  const cameraRef = useRef(null);
  const mapRef = useRef(null);
  const pauseStartTimeRef = useRef(null);
  const totalPauseDurationRef = useRef(0);
  const locationPollIntervalRef = useRef(null);

  const resetRecordingState = useCallback(() => {
    setIsRecording(false);
    setIsPaused(false);
    setStartTime(null);
    pauseStartTimeRef.current = null;
    totalPauseDurationRef.current = 0;
    setElapsedTime(0);
    setDuration('00:00:00');
    setSpeed(0);
    setDistance(0);
    setTrackingPath([]);
    setTrackingSegments([]);
    setLastPosition(null);
    setLastProcessedLocation(null);
    setJustResumed(false);
    setStartPoint(null);
    setDestinationPoint(null);
    setRouteGeometry(null);
    setRouteDetails(null);
    setParkingPoint(null);
    setStableParkingCoords(null);
    setMarkerVisible(false);
    setParkingModeEnabled(false);
    setShowStyleSelector(false);
    setShowScheduleModal(false);
    setShowSearchModal(false);
    setSearchCompactMode(false);
    setFollowUserLocation(false);
    setIsNavigationMode(false);
    setRemainingDistance(null);
    setEtaMinutes(null);
    setHasAnnouncedArrival(false);
    setCurrentScheduleId(null);
    if (locationPollIntervalRef.current) {
      clearInterval(locationPollIntervalRef.current);
      locationPollIntervalRef.current = null;
    }
  }, []);

  const formatDistanceDisplay = (distanceKm) => {
    if (distanceKm == null || !Number.isFinite(distanceKm)) return '--';
    if (distanceKm >= 1) {
      return `${distanceKm.toFixed(1)} km`;
    }
    return `${Math.max(0, Math.round(distanceKm * 1000))} m`;
  };

  const formatEtaDisplay = (minutes) => {
    if (minutes == null || !Number.isFinite(minutes)) return '--';
    const clamped = Math.max(0, minutes);
    if (clamped < 1) return '<1 min';
    if (clamped >= 60) {
      const hours = Math.floor(clamped / 60);
      const mins = Math.round(clamped % 60);
      return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
    }
    return `${Math.round(clamped)} min`;
  };

  useEffect(() => {
    const loadUpcomingCount = async () => {
      try {
        const userId = getCurrentUserId();
        if (!userId) {
          setUpcomingSchedulesCount(0);
          return;
        }
        const schedules = await getSchedulesByStatus(userId, 'scheduled');
        setUpcomingSchedulesCount(schedules.length);
      } catch (error) {}
    };
    loadUpcomingCount();

    const subscriptions = [
      DeviceEventEmitter.addListener('SCHEDULE_CREATED', loadUpcomingCount),
      DeviceEventEmitter.addListener('SCHEDULE_UPDATED', loadUpcomingCount),
      DeviceEventEmitter.addListener('SCHEDULE_DELETED', loadUpcomingCount),
    ];

    return () => {
      subscriptions.forEach(sub => sub.remove());
    };
  }, []);

  useFocusEffect(
    useCallback(() => {
      setSuppressNetworkToast(true);
      return () => setSuppressNetworkToast(false);
    }, [setSuppressNetworkToast])
  );

  useEffect(() => {
    if (route?.params?.schedule) {
      const schedule = route.params.schedule;
      handleGoToSchedule(schedule);
      navigation.setParams({ schedule: undefined });
    }
  }, [route?.params?.schedule]);

  useEffect(() => {
    if (!isNavigationMode) {
      setFollowUserLocation(false);
      setRemainingDistance(null);
      setEtaMinutes(null);
      setHasAnnouncedArrival(false);
    }
  }, [isNavigationMode]);

  useEffect(() => {
    if (route?.params?.reset) {
      resetRecordingState();
      if (locationPollIntervalRef.current) {
        clearInterval(locationPollIntervalRef.current);
        locationPollIntervalRef.current = null;
      }
      navigation.setParams({ reset: undefined });
    }
  }, [route?.params?.reset, navigation, resetRecordingState]);

  useEffect(() => {
    if (currentLocation && cameraRef.current && !startPoint && !isRecording) {
      cameraRef.current.setCamera({
        centerCoordinate: [currentLocation.longitude, currentLocation.latitude],
        zoomLevel: 16,
        animationDuration: 1000,
        animationMode: 'flyTo',
      });
    }
  }, [currentLocation, isRecording]);

  useEffect(() => {
    if (isRecording && !isPaused && hasLocationPermission) {
      if (!locationPollIntervalRef.current) {
        locationPollIntervalRef.current = setInterval(() => {
          refreshLocation().catch(() => {});
        }, 1000);
      }
    } else {
      if (locationPollIntervalRef.current) {
        clearInterval(locationPollIntervalRef.current);
        locationPollIntervalRef.current = null;
      }
    }

    return () => {
      if (locationPollIntervalRef.current) {
        clearInterval(locationPollIntervalRef.current);
        locationPollIntervalRef.current = null;
      }
    };
  }, [isRecording, isPaused, hasLocationPermission, refreshLocation]);

  useEffect(() => {
    if (isRecording && !isPaused && currentLocation) {
      if (justResumed) {
        setJustResumed(false);
        setLastProcessedLocation(currentLocation);
        return;
      }

      const isNewLocation = !lastProcessedLocation ||
        lastProcessedLocation.longitude !== currentLocation.longitude ||
        lastProcessedLocation.latitude !== currentLocation.latitude;

      if (isNewLocation) {
        const newPoint = [currentLocation.longitude, currentLocation.latitude];

        setTrackingSegments(prev => {
          const updated = [...prev];
          if (updated.length === 0) {
            updated.push([newPoint]);
          } else {
            const lastIdx = updated.length - 1;
            const lastSeg = updated[lastIdx] || [];
            const lastPoint = lastSeg[lastSeg.length - 1];

            if (!lastSeg.length || lastPoint[0] !== newPoint[0] || lastPoint[1] !== newPoint[1]) {
              updated[lastIdx] = [...lastSeg, newPoint];
            }
          }
          return updated;
        });

        if (lastPosition) {
          const distanceAdded = calculateDistance(
            lastPosition.latitude,
            lastPosition.longitude,
            currentLocation.latitude,
            currentLocation.longitude
          );
          setDistance(prevDist => prevDist + distanceAdded);
        }

        setLastPosition(currentLocation);
        setLastProcessedLocation(currentLocation);

        if (cameraRef.current) {
          try {
            cameraRef.current.setCamera({
              centerCoordinate: newPoint,
              animationDuration: 500,
              animationMode: 'easeTo',
            });
          } catch (e) {}
        }
      }
    } else if (isPaused) {
      setLastPosition(null);
    }
  }, [currentLocation, isRecording, isPaused, lastProcessedLocation, justResumed, lastPosition]);

  useEffect(() => {
    if (!isNavigationMode || !destinationPoint || !currentLocation) {
      return;
    }

    const { latitude: destLat, longitude: destLng } = destinationPoint;
    if (typeof destLat !== 'number' || typeof destLng !== 'number') {
      return;
    }

    const remaining = calculateDistance(
      currentLocation.latitude,
      currentLocation.longitude,
      destLat,
      destLng
    );
    setRemainingDistance(remaining);

    let speedToUse = speed > 0.3 ? speed : 0; // km/h
    if (speedToUse <= 0 && routeDetails?.rawDistanceKm && routeDetails?.rawDurationMinutes) {
      const plannedSpeed = routeDetails.rawDurationMinutes > 0
        ? routeDetails.rawDistanceKm / (routeDetails.rawDurationMinutes / 60)
        : 0;
      if (plannedSpeed > 0) {
        speedToUse = plannedSpeed;
      }
    }

    if (speedToUse > 0) {
      setEtaMinutes((remaining / speedToUse) * 60);
    } else {
      setEtaMinutes(null);
    }

    if (remaining <= 0.05 && !hasAnnouncedArrival) {
      setHasAnnouncedArrival(true);
      setRemainingDistance(0);
      setEtaMinutes(0);
      setIsNavigationMode(false);
      setFollowUserLocation(false);
      Alert.alert('Arrival', `You have reached ${destinationPoint?.name || 'your destination'}`);
    }
  }, [isNavigationMode, currentLocation, destinationPoint, speed, routeDetails, hasAnnouncedArrival]);

  useEffect(() => {
    let interval;
    if (isRecording && !isPaused && startTime) {
      interval = setInterval(() => {
        const totalTime = Date.now() - startTime;
        const activeTime = totalTime - totalPauseDurationRef.current;
        const elapsed = Math.floor(activeTime / 1000);

        setElapsedTime(elapsed);
        setDuration(formatDuration(elapsed));

        if (elapsed > 0 && distance > 0) {
          const speedKmh = (distance / elapsed) * 3600;
          setSpeed(speedKmh);
        } else {
          setSpeed(0);
        }
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [isRecording, isPaused, startTime, distance]);

  const centerOnUser = async () => {
    if (hasLocationPermission) {
      await refreshLocation();
    }
  };

  const handleRecord = () => {
    if (!isRecording) {
      if (isNavigationMode) {
        setShowSearchModal(false);
        setShowScheduleModal(false);
        setSearchCompactMode(false);
        setFollowUserLocation(true);
        setHasAnnouncedArrival(false);
        if (cameraRef.current) {
          cameraRef.current.setCamera({
            followUserMode: 'course',
            followUserLocation: true,
            zoomLevel: 16,
            pitch: 60,
            animationDuration: 500,
          });
        }
      }
      setIsRecording(true);
      setIsPaused(false);
      setStartTime(Date.now());
      pauseStartTimeRef.current = null;
      totalPauseDurationRef.current = 0;
      setTrackingPath([]);
      setTrackingSegments([]);
      setDistance(0);
      setElapsedTime(0);
      setLastPosition(null);
      setSpeed(0);
      setDuration('00:00:00');
    }
  };

  const handlePause = useCallback(() => {
    if (isPaused) {
      if (pauseStartTimeRef.current) {
        const pauseDuration = Date.now() - pauseStartTimeRef.current;
        totalPauseDurationRef.current += pauseDuration;
        pauseStartTimeRef.current = null;
      }
      setTrackingSegments(prev => [...prev, []]);
      setLastPosition(null);
      setLastProcessedLocation(null);
      setJustResumed(true);
    } else {
      pauseStartTimeRef.current = Date.now();
      setLastPosition(null);
      setLastProcessedLocation(null);
      setJustResumed(false);
    }
    setIsPaused(prev => !prev);
  }, [isPaused]);

  useEffect(() => {
    if (!route?.params?.pauseRecording) return;

    if (isRecording && !isPaused) {
      handlePause();
    }

    navigation.setParams({ pauseRecording: undefined });
  }, [route?.params?.pauseRecording, isRecording, isPaused, handlePause, navigation]);

  useEffect(() => {
    const subscription = DeviceEventEmitter.addListener('PAUSE_RECORDING', () => {
      if (isRecording && !isPaused) {
        handlePause();
      }
    });

    return () => subscription.remove();
  }, [isRecording, isPaused, handlePause]);

  const handleStop = () => {
    setFollowUserLocation(false);
    setIsNavigationMode(false);
    setRemainingDistance(null);
    setEtaMinutes(null);
    setHasAnnouncedArrival(false);

    const trackingData = {
      distance,
      duration,
      speed,
      trackingSegments: [...trackingSegments],
      elapsedTime,
      startTime,
      pauseDuration: totalPauseDurationRef.current,
    };

    navigation.navigate('SaveActivityScreen', {
      trackingData,
      scheduleId: currentScheduleId,
    });
  };

  const handleApplyRoute = async (route) => {
    setStartPoint(route.start);
    setDestinationPoint(route.destination);
    setRouteGeometry(route.geometry);

    setRouteDetails({
      distance: route.distance,
      duration: route.duration,
      start: route.start,
      destination: route.destination,
      rawDistanceKm: parseFloat(route.distance) || 0,
      rawDurationMinutes: typeof route.duration === 'number' ? route.duration : parseFloat(route.duration) || 0,
    });

    if (cameraRef.current && route.geometry) {
      const bounds = calculateRouteBounds(route.geometry.coordinates);
      const zoomLevel = calculateZoomLevel(bounds.lngDiff, bounds.latDiff);

      cameraRef.current.setCamera({
        centerCoordinate: [bounds.centerLng, bounds.centerLat],
        zoomLevel: zoomLevel,
        animationDuration: 1500,
        animationMode: 'flyTo',
      });
    }

    setSearchCompactMode(true);
    setShowScheduleModal(true);
  };

  const handleCloseSearchModal = () => {
    resetRecordingState();
  };

  const handleExpandSearchModal = () => {
    setSearchCompactMode(false);
  };

  const handleCloseScheduleModal = async (data) => {
    if (data?.clearRoute) {
      resetRecordingState();
      return;
    }

    if (data?.scheduleData) {
      try {
        const result = await createSchedule({
          startPoint: {
            name: data.scheduleData.start?.name || '',
            latitude: data.scheduleData.start?.latitude || 0,
            longitude: data.scheduleData.start?.longitude || 0,
          },
          destinationPoint: {
            name: data.scheduleData.destination?.name || '',
            latitude: data.scheduleData.destination?.latitude || 0,
            longitude: data.scheduleData.destination?.longitude || 0,
          },
          distance: parseFloat(data.scheduleData.distance) || 0,
          duration: parseInt(data.scheduleData.duration) || 0,
          scheduledDate: data.scheduleData.scheduledDate || new Date(),
          reminderTime: data.scheduleData.reminderTime || 'none',
          parkingLocation: data.scheduleData.parkingLocation || null,
        });

        DeviceEventEmitter.emit('SCHEDULE_CREATED');
        Alert.alert('Success', 'Schedule saved successfully!');
        resetRecordingState();
        return;
      } catch (error) {
        Alert.alert('Error', error.message || 'Failed to save schedule');
        return;
      }
    }

    setShowScheduleModal(false);
  };

  const handleParkingLocationSet = (location) => {
    setParkingPoint(location);
  };

  useEffect(() => {
    if (parkingPoint?.longitude && parkingPoint?.latitude) {
      const stableCoords = {
        longitude: parseFloat(parkingPoint.longitude.toFixed(6)),
        latitude: parseFloat(parkingPoint.latitude.toFixed(6)),
      };

      if (!stableParkingCoords ||
          Math.abs(stableParkingCoords.longitude - stableCoords.longitude) > 0.00001 ||
          Math.abs(stableParkingCoords.latitude - stableCoords.latitude) > 0.00001) {
        setStableParkingCoords(stableCoords);
        setMarkerVisible(true);
      }
    } else if (stableParkingCoords) {
      setStableParkingCoords(null);
      setMarkerVisible(false);
    }
  }, [parkingPoint]);

  const handleParkingModeChange = (enabled) => {
    setParkingModeEnabled(enabled);
    if (!enabled) {
      setParkingPoint(null);
      setStableParkingCoords(null);
      setMarkerVisible(false);
    }
  };

  const handleGoToSchedule = (schedule) => {
    resetRecordingState();

    setCurrentScheduleId(schedule.id);

    setStartPoint(schedule.startPoint);
    setDestinationPoint(schedule.destinationPoint);

    const fetchRoute = async () => {
      try {
        const url = `https://api.mapbox.com/directions/v5/mapbox/walking/` +
          `${schedule.startPoint.longitude},${schedule.startPoint.latitude};` +
          `${schedule.destinationPoint.longitude},${schedule.destinationPoint.latitude}?` +
          `geometries=geojson&overview=full&steps=true&access_token=${MAPBOX_ACCESS_TOKEN}`;

        const response = await fetch(url);
        const data = await response.json();

        if (data.routes?.length > 0) {
          const route = data.routes[0];
          const routeDistanceKm = route.distance / 1000;
          const routeDurationMinutes = route.duration / 60;

          setRouteGeometry(route.geometry);
          setRouteDetails({
            distance: routeDistanceKm.toFixed(2),
            duration: Math.round(routeDurationMinutes),
            start: schedule.startPoint,
            destination: schedule.destinationPoint,
            rawDistanceKm: routeDistanceKm,
            rawDurationMinutes: routeDurationMinutes,
          });

          setRemainingDistance(routeDistanceKm);
          setEtaMinutes(routeDurationMinutes);
          setHasAnnouncedArrival(false);

          if (cameraRef.current) {
            const bounds = calculateRouteBounds(route.geometry.coordinates);
            const zoomLevel = calculateZoomLevel(bounds.lngDiff, bounds.latDiff);

            cameraRef.current.setCamera({
              centerCoordinate: [bounds.centerLng, bounds.centerLat],
              zoomLevel: zoomLevel,
              animationDuration: 1500,
              animationMode: 'flyTo',
            });
          }

          setIsNavigationMode(true);
          setFollowUserLocation(false);
        }
      } catch (error) {
        Alert.alert('Error', 'Failed to load route');
      }
    };

    fetchRoute();
  };

  const handleExitNavigation = useCallback(() => {
    Alert.alert(
      'Exit navigation',
      'Do you want to stop navigation and clear the current route?',
      [
        { text: 'Continue', style: 'cancel' },
        {
          text: 'Stop navigation',
          style: 'destructive',
          onPress: () => {
            resetRecordingState();
          },
        },
      ]
    );
  }, [resetRecordingState]);

  const handleMapPress = useCallback(async (event) => {
    if (!showScheduleModal || !parkingModeEnabled) return;

    // Debounce to prevent double tap
    const now = Date.now();
    if (now - lastTapTime < 200) return;
    setLastTapTime(now);

    const { geometry } = event;
    const [longitude, latitude] = geometry.coordinates;
    const roundedLng = parseFloat(longitude.toFixed(6));
    const roundedLat = parseFloat(latitude.toFixed(6));

    setStableParkingCoords({ longitude: roundedLng, latitude: roundedLat });
    setMarkerVisible(true);

    try {
      const reverseGeocodeUrl = `https://api.mapbox.com/search/geocode/v6/reverse?` +
        `longitude=${longitude}&latitude=${latitude}&` +
        `access_token=${MAPBOX_ACCESS_TOKEN}`;

      const response = await fetch(reverseGeocodeUrl);
      const data = await response.json();

      let name = `Parking (${latitude.toFixed(4)}, ${longitude.toFixed(4)})`;

      if (data.features?.length > 0) {
        const feature = data.features[0];
        const fullAddress = feature.properties?.full_address ||
                           feature.properties?.place_formatted ||
                           feature.properties?.name ||
                           name;

        name = fullAddress.replace(/,?\s*\d{4,6}\s*,?\s*/g, ', ').replace(/,\s*,/g, ',').trim();
      }

      const newLocation = {
        name,
        coordinates: [roundedLng, roundedLat],
        latitude: roundedLat,
        longitude: roundedLng,
      };

      setParkingPoint((prev) => {
        if (prev &&
            Math.abs(prev.longitude - newLocation.longitude) < 0.000001 &&
            Math.abs(prev.latitude - newLocation.latitude) < 0.000001 &&
            prev.name === newLocation.name) {
          return prev;
        }
        return newLocation;
      });
    } catch (error) {
      const fallbackName = `Parking (${latitude.toFixed(4)}, ${longitude.toFixed(4)})`;
      const fallbackLocation = {
        name: fallbackName,
        coordinates: [roundedLng, roundedLat],
        latitude: roundedLat,
        longitude: roundedLng,
      };

      setParkingPoint((prev) => {
        if (prev &&
            Math.abs(prev.longitude - fallbackLocation.longitude) < 0.000001 &&
            Math.abs(prev.latitude - fallbackLocation.latitude) < 0.000001 &&
            prev.name === fallbackLocation.name) {
          return prev;
        }
        return fallbackLocation;
      });
    }
  }, [showScheduleModal, parkingModeEnabled, lastTapTime]);

  const initialCoordinate = currentLocation
    ? [currentLocation.longitude, currentLocation.latitude]
    : [106.6297, 10.8231];

  const destinationLabel = destinationPoint?.name || routeDetails?.destination?.name || 'Destination';
  const navigationDistanceText = formatDistanceDisplay(remainingDistance);
  const navigationEtaText = formatEtaDisplay(etaMinutes);

  const handleOpenSearch = async () => {
    const online = await isOnline().catch(() => false);
    if (!online) {
      Toast.show({
        type: 'error',
        text1: 'No internet connection',
        text2: 'Search requires network connectivity.',
        position: 'top',
      });
      return;
    }
    setShowSearchModal(true);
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
          style={styles.map}
          styleURL={selectedStyle}
          compassEnabled={false}
          scaleBarEnabled={false}
          logoEnabled={false}
          attributionEnabled={false}
          onPress={handleMapPress}
        >
          <Camera
            ref={cameraRef}
            zoomLevel={16}
            centerCoordinate={initialCoordinate}
            animationMode="flyTo"
            animationDuration={1000}
            followUserLocation={followUserLocation}
            followUserMode="course"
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

          {/* Walking Route Line (planned route) */}
          {routeGeometry && (
            <ShapeSource id="route-source" shape={routeGeometry}>
              <LineLayer
                id="route-layer"
                style={{
                  lineColor: 'rgba(107,114,128,0.6)',
                  lineWidth: 4,
                  lineDasharray: [1.2, 1.2],
                  lineCap: 'round',
                  lineJoin: 'round',
                }}
              />
            </ShapeSource>
          )}

          {/* Tracking Path Lines by segments (no line during pause) */}
          {trackingSegments.map((segment, idx) => (
            segment.length > 1 && (
              <ShapeSource
                key={`tracking-source-${idx}`}
                id={`tracking-source-${idx}`}
                shape={{
                  type: 'Feature',
                  geometry: {
                    type: 'LineString',
                    coordinates: segment,
                  },
                }}
              >
                <LineLayer
                  id={`tracking-layer-${idx}`}
                  style={{
                    lineColor: '#2563EB',
                    lineWidth: 5,
                    lineCap: 'round',
                    lineJoin: 'round',
                  }}
                />
              </ShapeSource>
            )
          ))}

          {/* Start Point Marker */}
          {startPoint?.longitude && startPoint?.latitude && !isNavigationMode && (
            <MarkerView
              id="start-marker"
              coordinate={[startPoint.longitude, startPoint.latitude]}
              anchor={{ x: 0.5, y: 0.5 }}
            >
              <View style={styles.startMarkerDot} />
            </MarkerView>
          )}

          {/* Destination Point Marker */}
          {destinationPoint?.longitude && destinationPoint?.latitude && (
            <MarkerView
              id="destination-marker"
              coordinate={[destinationPoint.longitude, destinationPoint.latitude]}
              anchor={{ x: 0.5, y: 1.0 }}
            >
              <View style={styles.markerPin}>
                <Icon name="location" size={30} color="#EF4444" />
              </View>
            </MarkerView>
          )}

          {/* Parking Point Marker */}
          {markerVisible && stableParkingCoords?.longitude && stableParkingCoords?.latitude && (
            <MarkerView
              key={`parking-${stableParkingCoords.longitude}-${stableParkingCoords.latitude}`}
              id="parking-marker"
              coordinate={[stableParkingCoords.longitude, stableParkingCoords.latitude]}
              anchor={{ x: 0.5, y: 0.5 }}
            >
              <View style={styles.parkingMarker}>
                <Text style={styles.parkingMarkerText}>P</Text>
              </View>
            </MarkerView>
          )}
        </MapView>

        {isNavigationMode && destinationPoint && (
          <View style={styles.navigationBanner} pointerEvents="box-none">
            <View style={styles.navigationCard}>
              <View style={styles.navigationHeaderRow}>
                <View style={styles.navigationInfo}>
                  <Text style={styles.navigationLabel}>Navigating to</Text>
                  <Text style={styles.navigationTitle} numberOfLines={1}>
                    {destinationLabel}
                  </Text>
                </View>
                <TouchableOpacity
                  onPress={handleExitNavigation}
                  style={styles.navigationCloseButton}
                  accessibilityLabel="Exit navigation"
                >
                  <Icon name="close" size={18} color="#111827" />
                </TouchableOpacity>
              </View>

              <View style={styles.navigationMetricsRow}>
                <View style={styles.navigationMetric}>
                  <Icon name="navigate-outline" size={16} color="#111827" />
                  <Text style={styles.navigationMetricValue}>{navigationDistanceText}</Text>
                </View>
                <View style={styles.navigationMetricDivider} />
                <View style={styles.navigationMetric}>
                  <Icon name="time-outline" size={16} color="#111827" />
                  <Text style={styles.navigationMetricValue}>{navigationEtaText}</Text>
                </View>
              </View>
            </View>
          </View>
        )}

        {/* Control Buttons - Hide when full search modal is open, but show when compact or schedule only */}
        {!showSearchModal && !isNavigationMode && (
          <>
            <TouchableOpacity
              style={styles.backButton}
              onPress={() => navigation.navigate('Home')}
              activeOpacity={0.8}
            >
              <Icon name="arrow-back" size={24} color="#000000" />
            </TouchableOpacity>

            {!searchCompactMode && (
              <TouchableOpacity
                style={styles.searchButton}
                onPress={handleOpenSearch}
                activeOpacity={0.8}
              >
                <Icon name="search" size={24} color="#000000" />
              </TouchableOpacity>
            )}

            {!searchCompactMode && (
              <TouchableOpacity
                style={styles.calendarButton}
                onPress={() => navigation.navigate('HikeCalendar')}
                activeOpacity={0.8}
              >
                <Icon name="calendar-outline" size={24} color="#000000" />
                {upcomingSchedulesCount > 0 && (
                  <View style={styles.badge}>
                    <Text style={styles.badgeText}>
                      {upcomingSchedulesCount > 9 ? '9+' : upcomingSchedulesCount}
                    </Text>
                  </View>
                )}
              </TouchableOpacity>
            )}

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
          </>
        )}

        {!showSearchModal && !showScheduleModal && (
          <View style={styles.recordControlContainer}>
            <RecordControl
              distance={distance}
              duration={duration}
              speed={speed}
              isRecording={isRecording}
              isPaused={isPaused}
              onRecord={handleRecord}
              onPause={handlePause}
              onStop={handleStop}
              isNavigationMode={isNavigationMode}
            />
          </View>
        )}

        {searchCompactMode && !showSearchModal && !isNavigationMode && (
          <View style={styles.searchContainer}>
            <SearchRouteModal
              visible={true}
              compactMode={true}
              onClose={handleCloseSearchModal}
              onExpandRequest={handleExpandSearchModal}
              onApplyRoute={handleApplyRoute}
              currentLocation={currentLocation}
            />
          </View>
        )}

        {showSearchModal && (
          <View style={styles.searchContainer}>
            <SearchRouteModal
              visible={showSearchModal}
              compactMode={false}
              onClose={handleCloseSearchModal}
              onExpandRequest={handleExpandSearchModal}
              onApplyRoute={handleApplyRoute}
              currentLocation={currentLocation}
            />
          </View>
        )}

        {showScheduleModal && (
          <HikeScheduleModal
            visible={showScheduleModal}
            routeDetails={routeDetails}
            onClose={handleCloseScheduleModal}
            currentLocation={currentLocation}
            onParkingLocationSet={handleParkingLocationSet}
            onParkingModeChange={handleParkingModeChange}
            parkingLocation={parkingPoint}
          />
        )}
      </View>

      <MapStyleSelector
        visible={showStyleSelector}
        selectedStyle={selectedStyle}
        onSelect={setSelectedStyle}
        onClose={() => setShowStyleSelector(false)}
      />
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
  backButton: {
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
  searchButton: {
    position: 'absolute',
    top: 50,
    right: 16,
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
  calendarButton: {
    position: 'absolute',
    top: 110,
    right: 16,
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
  badge: {
    position: 'absolute',
    top: -2,
    right: -2,
    backgroundColor: '#EF4444',
    borderRadius: 10,
    minWidth: 20,
    height: 20,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 5,
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  badgeText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: -0.3,
  },
  styleButton: {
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
  locationButton: {
    position: 'absolute',
    top: 170,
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
  navigationBanner: {
    position: 'absolute',
    top: 60,
    left: 0,
    right: 0,
    paddingHorizontal: 20,
    alignItems: 'center',
    zIndex: 12,
  },
  navigationCard: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    paddingHorizontal: 18,
    paddingVertical: 14,
    shadowColor: '#000000',
    shadowOpacity: 0.08,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
  },
  navigationHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  navigationInfo: {
    flex: 1,
    paddingRight: 12,
  },
  navigationLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#6B7280',
    letterSpacing: -0.2,
  },
  navigationTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#111827',
    letterSpacing: -0.3,
    marginTop: 2,
  },
  navigationCloseButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
  },
  navigationMetricsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 12,
  },
  navigationMetric: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  navigationMetricValue: {
    fontSize: 14,
    fontWeight: '600',
    color: '#111827',
    letterSpacing: -0.2,
  },
  navigationMetricDivider: {
    width: 1,
    height: 20,
    backgroundColor: '#E5E7EB',
    marginHorizontal: 12,
  },
  recordControlContainer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
  },
  searchContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 10,
  },
});

export default RecordScreen;
