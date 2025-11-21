export const validateHikeTitle = (title) => {
  if (!title || title.trim() === '') {
    return { valid: false, message: 'Title is required' };
  }
  if (title.trim().length < 3) {
    return { valid: false, message: 'Title must be at least 3 characters' };
  }
  if (title.trim().length > 100) {
    return { valid: false, message: 'Title must be less than 100 characters' };
  }
  return { valid: true, message: null };
};

export const validateHikeDescription = (description) => {
  if (!description || description.trim() === '') {
    return { valid: true, message: null };
  }
  if (description.trim().length > 400) {
    return { valid: false, message: 'Description must be less than 400 characters' };
  }
  return { valid: true, message: null };
};

export const validateDifficulty = (difficulty) => {
  const validLevels = ['Easy', 'Medium', 'Hard', 'Pro'];
  if (!difficulty || !validLevels.includes(difficulty)) {
    return { valid: false, message: 'Please select a valid difficulty level' };
  }
  return { valid: true, message: null };
};

export const validateVisibility = (visibility) => {
  const validOptions = ['public', 'followers', 'private'];
  if (!visibility || !validOptions.includes(visibility)) {
    return { valid: false, message: 'Please select a visibility option' };
  }
  return { valid: true, message: null };
};

export const validateTrackingSegments = (segments, isRequired = true) => {
  if (!isRequired && (!segments || segments.length === 0)) {
    return { valid: true, message: null };
  }

  if (!segments || !Array.isArray(segments)) {
    return { valid: false, message: 'Tracking data is invalid' };
  }
  if (segments.length === 0) {
    return { valid: false, message: 'No tracking data available' };
  }

  const hasValidSegment = segments.some(seg =>
    seg &&
    typeof seg === 'object' &&
    typeof seg.longitude === 'number' &&
    typeof seg.latitude === 'number'
  );

  if (!hasValidSegment) {
    return { valid: false, message: 'Tracking data is incomplete' };
  }
  return { valid: true, message: null };
};

export const validateGallery = (gallery) => {
  if (!gallery || gallery.length === 0) {
    return { valid: true, message: null };
  }
  if (gallery.length > 6) {
    return { valid: false, message: 'Maximum 6 gallery items allowed' };
  }
  return { valid: true, message: null };
};

export const validateScheduleDate = (date) => {
  if (!date) {
    return { valid: false, message: 'Schedule date is required' };
  }

  return { valid: true, message: null };
};

export const validateParkingLocation = (location) => {
  if (!location) {
    return { valid: true, message: null };
  }
  if (!location.name || location.name.trim() === '') {
    return { valid: false, message: 'Parking location name is required' };
  }
  if (typeof location.latitude !== 'number' || typeof location.longitude !== 'number') {
    return { valid: false, message: 'Invalid parking location coordinates' };
  }
  return { valid: true, message: null };
};

export const validateHikeData = (hikeData) => {
  const errors = {};

  const titleValidation = validateHikeTitle(hikeData.title);
  if (!titleValidation.valid) {
    errors.title = titleValidation.message;
  }

  const difficultyValidation = validateDifficulty(hikeData.difficulty);
  if (!difficultyValidation.valid) {
    errors.difficulty = difficultyValidation.message;
  }

  const visibilityValidation = validateVisibility(hikeData.visibility);
  if (!visibilityValidation.valid) {
    errors.visibility = visibilityValidation.message;
  }

  const isTrackingRequired = !hikeData.scheduleId;
  const trackingValidation = validateTrackingSegments(hikeData.trackingSegments, isTrackingRequired);
  if (!trackingValidation.valid) {
    errors.tracking = trackingValidation.message;
  }

  const descValidation = validateHikeDescription(hikeData.description);
  if (!descValidation.valid) {
    errors.description = descValidation.message;
  }

  const galleryValidation = validateGallery(hikeData.gallery);
  if (!galleryValidation.valid) {
    errors.gallery = galleryValidation.message;
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
};

export const validateScheduleData = (scheduleData) => {
  const errors = {};

  if (!scheduleData.startPoint || !scheduleData.startPoint.name) {
    errors.startPoint = 'Start point is required';
  }
  if (!scheduleData.destinationPoint || !scheduleData.destinationPoint.name) {
    errors.destinationPoint = 'Destination point is required';
  }

  const dateValidation = validateScheduleDate(scheduleData.scheduledDate);
  if (!dateValidation.valid) {
    errors.scheduledDate = dateValidation.message;
  }

  if (scheduleData.parkingLocation) {
    const parkingValidation = validateParkingLocation(scheduleData.parkingLocation);
    if (!parkingValidation.valid) {
      errors.parkingLocation = parkingValidation.message;
    }
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
};
