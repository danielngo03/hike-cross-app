import Mapbox from '@rnmapbox/maps';

const MAPBOX_TOKEN = 'pk.eyJ1IjoiZGFuaWVsbmdvIiwiYSI6ImNtZ290ZmM5cTI2N3EybXBxaDVkcm56czcifQ.4_F7eTY0b6A5JMLuH9rfnw';

// Initialize Mapbox
Mapbox.setAccessToken(MAPBOX_TOKEN);
Mapbox.setTelemetryEnabled(false);

// Map styles
export const MapStyles = {
  STREETS: 'mapbox://styles/mapbox/streets-v12',
  OUTDOORS: 'mapbox://styles/mapbox/outdoors-v12',
  LIGHT: 'mapbox://styles/mapbox/light-v11',
  DARK: 'mapbox://styles/mapbox/dark-v11',
  SATELLITE: 'mapbox://styles/mapbox/satellite-v9',
  SATELLITE_STREETS: 'mapbox://styles/mapbox/satellite-streets-v12',
};

// Default map configuration
export const defaultMapConfig = {
  styleURL: MapStyles.OUTDOORS,
  zoomLevel: 12,
  pitch: 0,
  heading: 0,
  animationMode: 'flyTo',
  animationDuration: 2000,
};

// Location tracking configuration
export const locationConfig = {
  distanceFilter: 10,
  desiredAccuracy: 'high',
};

export const MAPBOX_ACCESS_TOKEN = MAPBOX_TOKEN;
export { MAPBOX_TOKEN };
export default Mapbox;