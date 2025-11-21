const toRad = (degrees) => {
  return degrees * (Math.PI / 180);
};

const isCoordinateObject = (value) => {
  return (
    value &&
    typeof value.latitude === 'number' &&
    typeof value.longitude === 'number'
  );
};

export const calculateDistance = (...args) => {
  let coord1;
  let coord2;

  if (args.length === 2 && isCoordinateObject(args[0]) && isCoordinateObject(args[1])) {
    [coord1, coord2] = args;
  } else if (args.length === 4 && args.every((arg) => typeof arg === 'number')) {
    coord1 = { latitude: args[0], longitude: args[1] };
    coord2 = { latitude: args[2], longitude: args[3] };
  } else {
    return 0;
  }

  const R = 6371;
  const dLat = toRad(coord2.latitude - coord1.latitude);
  const dLon = toRad(coord2.longitude - coord1.longitude);

  const lat1 = toRad(coord1.latitude);
  const lat2 = toRad(coord2.latitude);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.sin(dLon / 2) * Math.sin(dLon / 2) * Math.cos(lat1) * Math.cos(lat2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return R * c;
};

export const formatDistance = (distanceInKm) => {
  if (distanceInKm < 1) {
    return `${Math.round(distanceInKm * 1000)} m`;
  }
  return `${distanceInKm.toFixed(2)} km`;
};

export const getCenterOfCoordinates = (coordinates) => {
  if (!coordinates || coordinates.length === 0) {
    return null;
  }

  if (coordinates.length === 1) {
    return coordinates[0];
  }

  let x = 0;
  let y = 0;
  let z = 0;

  coordinates.forEach((coord) => {
    const lat = toRad(coord.latitude);
    const lon = toRad(coord.longitude);

    x += Math.cos(lat) * Math.cos(lon);
    y += Math.cos(lat) * Math.sin(lon);
    z += Math.sin(lat);
  });

  const total = coordinates.length;
  x = x / total;
  y = y / total;
  z = z / total;

  const centralLongitude = Math.atan2(y, x);
  const centralSquareRoot = Math.sqrt(x * x + y * y);
  const centralLatitude = Math.atan2(z, centralSquareRoot);

  return {
    latitude: centralLatitude * (180 / Math.PI),
    longitude: centralLongitude * (180 / Math.PI),
  };
};

export const getBoundingBox = (coordinates, padding = 0.1) => {
  if (!coordinates || coordinates.length === 0) {
    return null;
  }

  let minLat = coordinates[0].latitude;
  let maxLat = coordinates[0].latitude;
  let minLon = coordinates[0].longitude;
  let maxLon = coordinates[0].longitude;

  coordinates.forEach((coord) => {
    minLat = Math.min(minLat, coord.latitude);
    maxLat = Math.max(maxLat, coord.latitude);
    minLon = Math.min(minLon, coord.longitude);
    maxLon = Math.max(maxLon, coord.longitude);
  });

  const latPadding = (maxLat - minLat) * padding;
  const lonPadding = (maxLon - minLon) * padding;

  return {
    ne: [maxLon + lonPadding, maxLat + latPadding],
    sw: [minLon - lonPadding, minLat - latPadding],
  };
};

export const coordinateToGeoJSON = (coordinate, properties = {}) => {
  return {
    type: 'Feature',
    geometry: {
      type: 'Point',
      coordinates: [coordinate.longitude, coordinate.latitude],
    },
    properties,
  };
};

export const coordinatesToLineString = (coordinates, properties = {}) => {
  return {
    type: 'Feature',
    geometry: {
      type: 'LineString',
      coordinates: coordinates.map((coord) => [coord.longitude, coord.latitude]),
    },
    properties,
  };
};

export const calculateRouteDistance = (coordinates) => {
  if (!coordinates || coordinates.length < 2) {
    return 0;
  }

  let totalDistance = 0;
  for (let i = 0; i < coordinates.length - 1; i++) {
    totalDistance += calculateDistance(coordinates[i], coordinates[i + 1]);
  }

  return totalDistance;
};

export const formatCoordinate = (coordinate, precision = 6) => {
  return `${coordinate.latitude.toFixed(precision)}, ${coordinate.longitude.toFixed(precision)}`;
};

export const isValidCoordinate = (coordinate) => {
  if (!coordinate) return false;
  const { latitude, longitude } = coordinate;
  return (
    typeof latitude === 'number' &&
    typeof longitude === 'number' &&
    latitude >= -90 &&
    latitude <= 90 &&
    longitude >= -180 &&
    longitude <= 180
  );
};

export const calculateBearing = (start, end) => {
  const startLat = toRad(start.latitude);
  const startLon = toRad(start.longitude);
  const endLat = toRad(end.latitude);
  const endLon = toRad(end.longitude);

  const dLon = endLon - startLon;

  const y = Math.sin(dLon) * Math.cos(endLat);
  const x =
    Math.cos(startLat) * Math.sin(endLat) -
    Math.sin(startLat) * Math.cos(endLat) * Math.cos(dLon);

  let bearing = Math.atan2(y, x);
  bearing = bearing * (180 / Math.PI);
  bearing = (bearing + 360) % 360;

  return bearing;
};

export const bearingToDirection = (bearing) => {
  const directions = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  const index = Math.round(bearing / 45) % 8;
  return directions[index];
};

export const createFeatureCollection = (features) => {
  return {
    type: 'FeatureCollection',
    features: features || [],
  };
};

export const getZoomLevelForRadius = (radiusInKm) => {
  if (radiusInKm > 100) return 8;
  if (radiusInKm > 50) return 9;
  if (radiusInKm > 20) return 10;
  if (radiusInKm > 10) return 11;
  if (radiusInKm > 5) return 12;
  if (radiusInKm > 2) return 13;
  if (radiusInKm > 1) return 14;
  return 15;
};

export const formatDuration = (seconds) => {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(
    secs
  ).padStart(2, '0')}`;
};

export const calculateZoomLevel = (lngDiff, latDiff) => {
  const maxDiff = Math.max(lngDiff, latDiff);
  let zoomLevel = 15;
  if (maxDiff > 0.1) zoomLevel = 11;
  else if (maxDiff > 0.05) zoomLevel = 12;
  else if (maxDiff > 0.02) zoomLevel = 13;
  else if (maxDiff > 0.01) zoomLevel = 14;
  return zoomLevel;
};

export const calculateRouteBounds = (coordinates) => {
  const lngs = coordinates.map((c) => c[0]);
  const lats = coordinates.map((c) => c[1]);
  const minLng = Math.min(...lngs);
  const maxLng = Math.max(...lngs);
  const minLat = Math.min(...lats);
  const maxLat = Math.max(...lats);

  const centerLng = (minLng + maxLng) / 2;
  const centerLat = (minLat + maxLat) / 2;

  return {
    minLng,
    maxLng,
    minLat,
    maxLat,
    centerLng,
    centerLat,
    lngDiff: maxLng - minLng,
    latDiff: maxLat - minLat,
  };
};

const getDistanceInMeters = (coord1, coord2) => {
  const R = 6371000;
  const lat1 = toRad(coord1[1]);
  const lat2 = toRad(coord2[1]);
  const deltaLat = toRad(coord2[1] - coord1[1]);
  const deltaLng = toRad(coord2[0] - coord1[0]);

  const a =
    Math.sin(deltaLat / 2) * Math.sin(deltaLat / 2) +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(deltaLng / 2) * Math.sin(deltaLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return R * c;
};

const perpendicularDistance = (point, lineStart, lineEnd) => {
  const [px, py] = point;
  const [x1, y1] = lineStart;
  const [x2, y2] = lineEnd;

  const dx = x2 - x1;
  const dy = y2 - y1;

  if (dx === 0 && dy === 0) {
    return Math.sqrt((px - x1) ** 2 + (py - y1) ** 2);
  }

  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / (dx * dx + dy * dy)));
  const projX = x1 + t * dx;
  const projY = y1 + t * dy;

  return Math.sqrt((px - projX) ** 2 + (py - projY) ** 2);
};

const douglasPeucker = (points, epsilon) => {
  if (points.length <= 2) return points;

  let maxDistance = 0;
  let maxIndex = 0;
  const start = points[0];
  const end = points[points.length - 1];

  for (let i = 1; i < points.length - 1; i++) {
    const distance = perpendicularDistance(points[i], start, end);
    if (distance > maxDistance) {
      maxDistance = distance;
      maxIndex = i;
    }
  }

  if (maxDistance > epsilon) {
    const left = douglasPeucker(points.slice(0, maxIndex + 1), epsilon);
    const right = douglasPeucker(points.slice(maxIndex), epsilon);
    return [...left.slice(0, -1), ...right];
  }

  return [start, end];
};

const douglasPeuckerMeters = (points, epsilonMeters) => {
  if (points.length <= 2) return points;

  const stack = [[0, points.length - 1]];
  const keep = new Set([0, points.length - 1]);

  while (stack.length > 0) {
    const [startIdx, endIdx] = stack.pop();

    if (endIdx - startIdx <= 1) continue;

    const start = points[startIdx];
    const end = points[endIdx];

    const lineLength = getDistanceInMeters(start, end);

    let maxDistance = 0;
    let maxIndex = startIdx;

    for (let i = startIdx + 1; i < endIdx; i++) {
      const point = points[i];

      const distToStart = getDistanceInMeters(point, start);
      const distToEnd = getDistanceInMeters(point, end);

      const s = (distToStart + distToEnd + lineLength) / 2;
      const area = Math.sqrt(Math.max(0, s * (s - distToStart) * (s - distToEnd) * (s - lineLength)));
      const perpDist = lineLength > 0 ? (2 * area) / lineLength : distToStart;

      if (perpDist > maxDistance) {
        maxDistance = perpDist;
        maxIndex = i;
      }
    }

    if (maxDistance > epsilonMeters) {
      keep.add(maxIndex);
      stack.push([startIdx, maxIndex]);
      stack.push([maxIndex, endIdx]);
    }
  }

  return points.filter((_, i) => keep.has(i));
};

export const optimizeTrackingSegments = (
  trackingSegments,
  options = {
    minDistance: 8,
    simplifyTolerance: 12,
    adaptiveFiltering: true,
    keepTurningPoints: true,
  }
) => {
  if (!trackingSegments || !Array.isArray(trackingSegments) || trackingSegments.length === 0) {
    return [];
  }

  const optimized = [];

  trackingSegments.forEach((segment) => {
    if (!Array.isArray(segment) || segment.length === 0) return;

    let workingSegment = segment;
    if (segment.length > 500) {
      const preFiltered = [segment[0]];
      for (let i = 1; i < segment.length; i++) {
        const lastPoint = preFiltered[preFiltered.length - 1];
        const currentPoint = segment[i];
        if (Array.isArray(lastPoint) && Array.isArray(currentPoint) &&
            lastPoint.length >= 2 && currentPoint.length >= 2) {
          const dist = getDistanceInMeters(lastPoint, currentPoint);
          if (dist >= options.minDistance * 1.5) {
            preFiltered.push(currentPoint);
          }
        }
      }
      const last = segment[segment.length - 1];
      if (preFiltered[preFiltered.length - 1] !== last) {
        preFiltered.push(last);
      }
      workingSegment = preFiltered;
    }

    let filtered = [workingSegment[0]];

    for (let i = 1; i < workingSegment.length; i++) {
      const lastPoint = filtered[filtered.length - 1];
      const currentPoint = workingSegment[i];

      if (!Array.isArray(lastPoint) || !Array.isArray(currentPoint) ||
          lastPoint.length < 2 || currentPoint.length < 2) {
        continue;
      }

      const distance = getDistanceInMeters(lastPoint, currentPoint);

      let isTurningPoint = false;
      if (options.keepTurningPoints && filtered.length >= 2 && i < workingSegment.length - 1) {
        const prevPoint = filtered[filtered.length - 2];
        const nextPoint = workingSegment[i + 1];

        if (Array.isArray(prevPoint) && Array.isArray(nextPoint) &&
            prevPoint.length >= 2 && nextPoint.length >= 2) {
          const angle1 = Math.atan2(currentPoint[1] - prevPoint[1], currentPoint[0] - prevPoint[0]);
          const angle2 = Math.atan2(nextPoint[1] - currentPoint[1], nextPoint[0] - currentPoint[0]);
          let angleDiff = Math.abs(angle2 - angle1) * (180 / Math.PI);
          if (angleDiff > 180) angleDiff = 360 - angleDiff;

          isTurningPoint = angleDiff > 20;
        }
      }

      if (distance >= options.minDistance || isTurningPoint) {
        filtered.push(currentPoint);
      }
    }

    const lastOriginal = workingSegment[workingSegment.length - 1];
    const lastFiltered = filtered[filtered.length - 1];
    if (lastOriginal !== lastFiltered && Array.isArray(lastOriginal) && lastOriginal.length >= 2) {
      const distance = getDistanceInMeters(lastFiltered, lastOriginal);
      if (distance > 1) {
        filtered.push(lastOriginal);
      }
    }

    if (filtered.length > 2 && filtered.length < 1000) {
      filtered = douglasPeuckerMeters(filtered, options.simplifyTolerance);
    }

    if (filtered.length > 0) {
      optimized.push(filtered);
    }
  });

  return optimized;
};

export const getOptimizationStats = (original, optimized) => {
  const originalCount = original.reduce((sum, seg) => sum + (seg?.length || 0), 0);
  const optimizedCount = optimized.reduce((sum, seg) => sum + (seg?.length || 0), 0);
  const reduction = originalCount > 0 ? ((originalCount - optimizedCount) / originalCount) * 100 : 0;

  return {
    originalPoints: originalCount,
    optimizedPoints: optimizedCount,
    removed: originalCount - optimizedCount,
    reductionPercent: Math.round(reduction),
  };
};
