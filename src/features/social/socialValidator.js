export const validateSearchQuery = (query) => {
  if (!query || typeof query !== 'string') {
    return { valid: false, message: 'Search query is required' };
  }
  const trimmed = query.trim();
  if (trimmed === '') {
    return { valid: false, message: 'Search query cannot be empty' };
  }
  if (trimmed.length > 100) {
    return { valid: false, message: 'Search query must be less than 100 characters' };
  }
  return { valid: true, message: null };
};
