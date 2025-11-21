import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
} from 'react-native';
import Icon from 'react-native-vector-icons/Ionicons';
import { MAPBOX_ACCESS_TOKEN } from '../../config/mapboxConfig';

const SearchRouteModal = ({ visible, onClose, onApplyRoute, currentLocation, compactMode = false, onExpandRequest }) => {
  const [startPoint, setStartPoint] = useState(null);
  const [destinationPoint, setDestinationPoint] = useState(null);
  const [startQuery, setStartQuery] = useState('');
  const [destQuery, setDestQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [activeInput, setActiveInput] = useState(null);
  const searchTimeout = useRef(null);
  const startInputRef = useRef(null);
  const destInputRef = useRef(null);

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
      throw new Error('No address found');
    } catch (error) {
      throw error;
    }
  };

  useEffect(() => {
    if (visible && currentLocation && !startPoint) {
      reverseGeocodeLocation(currentLocation.latitude, currentLocation.longitude)
        .then(addressName => {
          setStartPoint({
            name: addressName,
            displayName: 'Current Location',
            coordinates: [currentLocation.longitude, currentLocation.latitude],
            latitude: currentLocation.latitude,
            longitude: currentLocation.longitude,
          });
        })
        .catch(() => {
          setStartPoint({
            name: `${currentLocation.latitude.toFixed(4)}, ${currentLocation.longitude.toFixed(4)}`,
            displayName: 'Current Location',
            coordinates: [currentLocation.longitude, currentLocation.latitude],
            latitude: currentLocation.latitude,
            longitude: currentLocation.longitude,
          });
        });
    }
  }, [visible, currentLocation]);

  useEffect(() => {
    const query = activeInput === 'start' ? startQuery : destQuery;

    if (query.trim().length >= 2) {
      if (searchTimeout.current) {
        clearTimeout(searchTimeout.current);
      }

      searchTimeout.current = setTimeout(() => {
        performSearch(query);
      }, 300);
    } else {
      setSearchResults([]);
    }

    return () => {
      if (searchTimeout.current) {
        clearTimeout(searchTimeout.current);
      }
    };
  }, [startQuery, destQuery, activeInput]);

  const performSearch = async (query) => {
    setLoading(true);
    try {
      const proximity = currentLocation
        ? `${currentLocation.longitude},${currentLocation.latitude}`
        : '106.6297,10.8231';

      const searchBoxUrl = `https://api.mapbox.com/search/searchbox/v1/suggest?` +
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
        const uniqueSuggestions = data.suggestions.filter((suggestion, index, self) => {
          const firstIndex = self.findIndex(s =>
            s.mapbox_id === suggestion.mapbox_id ||
            (s.name === suggestion.name && s.place_formatted === suggestion.place_formatted)
          );
          return index === firstIndex;
        });

        const features = uniqueSuggestions.map(suggestion => ({
          id: suggestion.mapbox_id || suggestion.name,
          text: suggestion.name || suggestion.address || '',
          place_name: suggestion.full_address || suggestion.place_formatted || suggestion.name || '',
          center: [0, 0],
          geometry: { coordinates: [0, 0] },
          place_type: [suggestion.feature_type || 'place'],
          relevance: 1,
          properties: {
            mapbox_id: suggestion.mapbox_id,
            feature_type: suggestion.feature_type,
          },
        })).slice(0, 8);

        setSearchResults(features);
      } else {
        setSearchResults([]);
      }
    } catch (error) {
      setSearchResults([]);
    } finally {
      setLoading(false);
    }
  };

  const handleSelectResult = async (result) => {
    if (result.properties?.mapbox_id) {
      try {
        const retrieveUrl = `https://api.mapbox.com/search/searchbox/v1/retrieve/${result.properties.mapbox_id}?` +
          `session_token=${Date.now()}&` +
          `access_token=${MAPBOX_ACCESS_TOKEN}`;

        const response = await fetch(retrieveUrl);
        const data = await response.json();

        if (data.features?.length > 0) {
          const feature = data.features[0];
          const coords = feature.geometry?.coordinates;

          if (coords?.length === 2) {
            let displayName = result.text || feature.properties?.name || '';
            const fullAddress = feature.properties?.full_address || feature.properties?.place_formatted || result.place_name || '';

            const cleanAddress = fullAddress.replace(/,?\s*\d{4,6}\s*,?\s*/g, ', ').replace(/,\s*,/g, ',').trim();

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

            if (activeInput === 'start') {
              setStartPoint(location);
              setStartQuery('');
              setSearchResults([]);
              setActiveInput(null);
              setTimeout(() => {
                if (startInputRef.current) {
                  startInputRef.current.setNativeProps({
                    selection: { start: 0, end: 0 }
                  });
                }
              }, 0);
            } else if (activeInput === 'destination') {
              setDestinationPoint(location);
              setDestQuery('');
              setSearchResults([]);
              setActiveInput(null);
              setTimeout(() => {
                if (destInputRef.current) {
                  destInputRef.current.setNativeProps({
                    selection: { start: 0, end: 0 }
                  });
                }
              }, 0);
              if (startPoint) {
                handleApply(startPoint, location);
              }
            }
            return;
          }
        }
      } catch (error) {}
    }

    if (result.center?.[0] && result.center?.[1]) {
      let displayName = result.text || '';
      const fullAddress = result.place_name || '';

      const cleanAddress = fullAddress.replace(/,?\s*\d{4,6}\s*,?\s*/g, ', ').replace(/,\s*,/g, ',').trim();

      if (displayName && !cleanAddress.includes(displayName)) {
        displayName = `${displayName}, ${cleanAddress}`;
      } else {
        displayName = cleanAddress;
      }

      const location = {
        name: displayName,
        coordinates: result.center,
        latitude: result.center[1],
        longitude: result.center[0],
      };

      if (activeInput === 'start') {
        setStartPoint(location);
        setStartQuery('');
        setSearchResults([]);
        setActiveInput(null);
        setTimeout(() => {
          if (startInputRef.current) {
            startInputRef.current.setNativeProps({
              selection: { start: 0, end: 0 }
            });
          }
        }, 0);
      } else if (activeInput === 'destination') {
        setDestinationPoint(location);
        setDestQuery('');
        setSearchResults([]);
        setActiveInput(null);
        setTimeout(() => {
          if (destInputRef.current) {
            destInputRef.current.setNativeProps({
              selection: { start: 0, end: 0 }
            });
          }
        }, 0);
        if (startPoint) {
          handleApply(startPoint, location);
        }
      }
    }
  };

  const handleUseCurrentLocation = async (inputType) => {
    if (currentLocation) {
      try {
        const addressName = await reverseGeocodeLocation(
          currentLocation.latitude,
          currentLocation.longitude
        );

        const location = {
          name: addressName,
          displayName: 'Current Location',
          coordinates: [currentLocation.longitude, currentLocation.latitude],
          latitude: currentLocation.latitude,
          longitude: currentLocation.longitude,
        };

        if (inputType === 'start') {
          setStartPoint(location);
          setStartQuery('');
        } else if (inputType === 'destination') {
          setDestinationPoint(location);
          setDestQuery('');
          if (startPoint) {
            handleApply(startPoint, location);
          }
        }
      } catch (error) {
        const location = {
          name: `${currentLocation.latitude.toFixed(4)}, ${currentLocation.longitude.toFixed(4)}`,
          displayName: 'Current Location',
          coordinates: [currentLocation.longitude, currentLocation.latitude],
          latitude: currentLocation.latitude,
          longitude: currentLocation.longitude,
        };

        if (inputType === 'start') {
          setStartPoint(location);
          setStartQuery('');
        } else if (inputType === 'destination') {
          setDestinationPoint(location);
          setDestQuery('');
          if (startPoint) {
            handleApply(startPoint, location);
          }
        }
      }

      setSearchResults([]);
      setActiveInput(null);
    }
  };

  const handleSwapLocations = () => {
    if (startPoint && destinationPoint) {
      const tempStart = startPoint;
      setStartPoint(destinationPoint);
      setDestinationPoint(tempStart);
      handleApply(destinationPoint, tempStart);
    }
  };

  const handleApply = async (start, destination) => {
    const startLoc = start || startPoint;
    const destLoc = destination || destinationPoint;

    if (startLoc && destLoc) {
      setLoading(true);
      try {
        const url = `https://api.mapbox.com/directions/v5/mapbox/walking/` +
          `${startLoc.longitude},${startLoc.latitude};${destLoc.longitude},${destLoc.latitude}?` +
          `geometries=geojson&overview=full&steps=true&access_token=${MAPBOX_ACCESS_TOKEN}`;

        const response = await fetch(url);
        const data = await response.json();

        if (data.routes?.length > 0) {
          const route = data.routes[0];
          const routeData = {
            start: startLoc,
            destination: destLoc,
            geometry: route.geometry,
            distance: (route.distance / 1000).toFixed(2),
            duration: Math.round(route.duration / 60),
          };

          onApplyRoute(routeData);
        }
      } catch (error) {}
      finally {
        setLoading(false);
      }
    }
  };

  const handleClose = () => {
    setStartPoint(null);
    setDestinationPoint(null);
    setStartQuery('');
    setDestQuery('');
    setSearchResults([]);
    setActiveInput(null);
    onClose();
  };

  if (!visible) return null;

  if (compactMode && startPoint && destinationPoint) {
    return (
      <View style={styles.compactContainer}>
        <View style={styles.compactCard}>
          <View style={styles.compactContent}>
            <View style={styles.compactRouteInfo}>
              <View style={styles.compactStartDest}>
                <Icon name="radio-button-on" size={14} color="#10B981" />
                <Text style={styles.compactLocationText} numberOfLines={1}>
                  {startPoint.displayName || startPoint.name}
                </Text>
              </View>
              <Icon name="arrow-forward" size={12} color="#9CA3AF" style={styles.compactArrow} />
              <View style={styles.compactStartDest}>
                <Icon name="location" size={14} color="#EF4444" />
                <Text style={styles.compactLocationText} numberOfLines={1}>
                  {destinationPoint.displayName || destinationPoint.name}
                </Text>
              </View>
            </View>
            <View style={styles.compactActions}>
              <TouchableOpacity onPress={onExpandRequest} style={styles.compactExpandButton}>
                <Icon name="chevron-down" size={18} color="#4A90E2" />
              </TouchableOpacity>
              <TouchableOpacity onPress={handleClose} style={styles.compactCloseButton}>
                <Icon name="close" size={18} color="#6B7280" />
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.searchCard}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Search Location</Text>
          <TouchableOpacity onPress={handleClose} style={styles.closeButton}>
            <Icon name="close" size={22} color="#000000" />
          </TouchableOpacity>
        </View>

        <View style={styles.searchInputsContainer}>
          <View style={[styles.inputRow, activeInput === 'start' && styles.inputRowActive]}>
            <Icon name="radio-button-on" size={18} color="#000000" style={styles.inputIcon} />
            <TextInput
              ref={startInputRef}
              style={styles.searchInput}
              value={activeInput === 'start' ? startQuery : (startPoint ? (startPoint.displayName || startPoint.name) : '')}
              onChangeText={(text) => {
                setActiveInput('start');
                setStartQuery(text);
              }}
              onFocus={() => setActiveInput('start')}
              placeholder="Start location"
              placeholderTextColor="#9CA3AF"
            />
            {startPoint || startQuery ? (
              <TouchableOpacity
                onPress={() => {
                  setStartPoint(null);
                  setStartQuery('');
                  setSearchResults([]);
                }}
                style={styles.clearIconButton}
              >
                <Icon name="close-circle" size={18} color="#D1D5DB" />
              </TouchableOpacity>
            ) : (
              <TouchableOpacity
                onPress={() => handleUseCurrentLocation('start')}
                style={styles.clearIconButton}
              >
                <Icon name="locate" size={18} color="#000000" />
              </TouchableOpacity>
            )}
          </View>

          <View style={styles.divider} />

          <View style={[styles.inputRow, activeInput === 'destination' && styles.inputRowActive]}>
            <Icon name="location" size={18} color="#000000" style={styles.inputIcon} />
            <TextInput
              ref={destInputRef}
              style={styles.searchInput}
              value={activeInput === 'destination' ? destQuery : (destinationPoint ? (destinationPoint.displayName || destinationPoint.name) : '')}
              onChangeText={(text) => {
                setActiveInput('destination');
                setDestQuery(text);
              }}
              onFocus={() => setActiveInput('destination')}
              placeholder="Where to?"
              placeholderTextColor="#9CA3AF"
            />
            {startPoint && destinationPoint && (
              <TouchableOpacity onPress={handleSwapLocations} style={styles.swapButton}>
                <Icon name="swap-horizontal" size={18} color="#4A90E2" />
              </TouchableOpacity>
            )}
            {destinationPoint || destQuery ? (
              <TouchableOpacity
                onPress={() => {
                  setDestinationPoint(null);
                  setDestQuery('');
                  setSearchResults([]);
                }}
                style={styles.clearIconButton}
              >
                <Icon name="close-circle" size={18} color="#D1D5DB" />
              </TouchableOpacity>
            ) : (
              <TouchableOpacity
                onPress={() => handleUseCurrentLocation('destination')}
                style={styles.clearIconButton}
              >
                <Icon name="locate" size={18} color="#000000" />
              </TouchableOpacity>
            )}
          </View>
        </View>

        {loading && activeInput && (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="small" color="#000000" />
          </View>
        )}

        {!loading && searchResults.length > 0 && activeInput && (
          <ScrollView
            style={styles.resultsScrollView}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {searchResults.map((result, index) => (
              <TouchableOpacity
                key={result.id || index}
                style={styles.resultItem}
                onPress={() => handleSelectResult(result)}
              >
                <Icon name="location-outline" size={18} color="#6B7280" />
                <View style={styles.resultTextContainer}>
                  <Text style={styles.resultName} numberOfLines={1}>
                    {result.text}
                  </Text>
                  <Text style={styles.resultAddress} numberOfLines={1}>
                    {result.place_name}
                  </Text>
                </View>
              </TouchableOpacity>
            ))}
          </ScrollView>
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingTop: 60,
    paddingHorizontal: 16,
    backgroundColor: 'transparent',
  },
  searchCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 8,
    maxHeight: 420,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '600',
    color: '#000000',
    letterSpacing: -0.4,
  },
  closeButton: {
    padding: 4,
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchInputsContainer: {
    padding: 14,
    gap: 8,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 14,
    borderRadius: 10,
    gap: 10,
    backgroundColor: '#FAFAFA',
  },
  inputRowActive: {
    backgroundColor: '#F9FAFB',
    borderWidth: 1,
    borderColor: '#000000',
  },
  inputIcon: {
    marginLeft: 0,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    fontWeight: '500',
    color: '#000000',
    letterSpacing: -0.3,
    padding: 0,
  },
  swapButton: {
    padding: 2,
    marginRight: 4,
  },
  clearIconButton: {
    padding: 2,
  },
  divider: {
    height: 1,
    backgroundColor: '#F3F4F6',
    marginVertical: 2,
  },
  currentLocationButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 4,
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  currentLocationText: {
    fontSize: 13,
    color: '#000000',
    fontWeight: '600',
    letterSpacing: -0.2,
  },
  loadingContainer: {
    paddingVertical: 20,
    paddingHorizontal: 16,
    alignItems: 'center',
  },
  resultsScrollView: {
    maxHeight: 240,
    paddingHorizontal: 16,
  },
  resultItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 12,
    gap: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F9FAFB',
  },
  resultTextContainer: {
    flex: 1,
  },
  resultName: {
    fontSize: 14,
    fontWeight: '600',
    color: '#000000',
    marginBottom: 3,
    letterSpacing: -0.3,
  },
  resultAddress: {
    fontSize: 12,
    color: '#6B7280',
    letterSpacing: -0.2,
  },
  applyButtonContainer: {
    padding: 12,
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
  },
  applyButton: {
    flexDirection: 'row',
    backgroundColor: '#000000',
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  applyButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#FFFFFF',
    letterSpacing: -0.2,
  },
  compactContainer: {
    paddingTop: 60,
    paddingHorizontal: 16,
    backgroundColor: 'transparent',
  },
  compactCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  compactContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    paddingHorizontal: 12,
    gap: 8,
  },
  compactRouteInfo: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  compactStartDest: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    flex: 1,
    minWidth: 0,
  },
  compactLocationText: {
    fontSize: 12,
    fontWeight: '500',
    color: '#000000',
    letterSpacing: -0.2,
    flex: 1,
  },
  compactArrow: {
    marginHorizontal: 2,
  },
  compactActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  compactExpandButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#F0F9FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  compactCloseButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#F9FAFB',
    alignItems: 'center',
    justifyContent: 'center',
  },
});

export default SearchRouteModal;
