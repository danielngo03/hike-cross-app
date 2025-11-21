export const validateMapBounds = (bounds) => {
  if (!bounds) {
    return { valid: false, error: 'Bounds are required' };
  }

  const { northEast, southWest } = bounds;
  if (!northEast || !southWest) {
    return { valid: false, error: 'Bounds must have northEast and southWest' };
  }

  if (
    typeof northEast.latitude !== 'number' ||
    typeof northEast.longitude !== 'number' ||
    typeof southWest.latitude !== 'number' ||
    typeof southWest.longitude !== 'number'
  ) {
    return { valid: false, error: 'Bounds coordinates must be numbers' };
  }

  if (northEast.latitude <= southWest.latitude) {
    return { valid: false, error: 'Invalid bounds: northEast.latitude must be greater than southWest.latitude' };
  }

  if (northEast.longitude <= southWest.longitude) {
    return { valid: false, error: 'Invalid bounds: northEast.longitude must be greater than southWest.longitude' };
  }

  return { valid: true };
};
