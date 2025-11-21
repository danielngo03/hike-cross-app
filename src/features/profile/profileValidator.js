export const validateDisplayName = displayName => {
  if (!displayName || displayName.trim() === '') {
    return { valid: false, message: 'Display name is required' };
  }
  if (displayName.trim().length < 3) {
    return {
      valid: false,
      message: 'Display name must be at least 3 characters long',
    };
  }
  if (!displayName.trim().match(/^[\p{L}\s]+$/u)) {
    return {
      valid: false,
      message: 'Display name can only contain letters and spaces',
    };
  }
  return { valid: true, message: null };
};

export const validateUsername = username => {
  if (!username || username.trim() === '') {
    return { valid: false, message: 'Username is required' };
  }
  if (username.length < 3 || username.length > 20) {
    return { valid: false, message: 'Username must be 3-20 characters' };
  }
  if (!username.match(/^[a-z0-9._]+$/)) {
    return {
      valid: false,
      message:
        'Username can only contain lowercase letters, numbers, dots (.) and underscores (_)',
    };
  }
  return { valid: true, message: null };
};

export const capitalizeDisplayName = text => {
  return text
    .toLowerCase()
    .split(' ')
    .map(word => {
      if (word.length === 0) return word;
      return word.charAt(0).toUpperCase() + word.slice(1);
    })
    .join(' ');
};

export const generateUsernameFromEmail = email => {
  if (!email) return '';
  const localPart = email.split('@')[0];
  let username = localPart.toLowerCase().replace(/[^a-z0-9._]/g, '_');
  username = username.replace(/[._]{2,}/g, '_');
  username = username.replace(/^[._]+|[._]+$/g, '');
  if (username.length < 3) {
    username = username + '123';
  }
  if (username.length > 20) {
    username = username.substring(0, 20);
  }
  return username;
};

export const generateUsernameSuggestions = baseUsername => {
  const suggestions = [];
  const randomNum = Math.floor(Math.random() * 999) + 1;
  const randomNum2 = Math.floor(Math.random() * 99) + 1;

  suggestions.push(`${baseUsername}${randomNum}`);
  suggestions.push(`${baseUsername}_${randomNum2}`);
  suggestions.push(`${baseUsername}.${randomNum}`);

  return suggestions;
};

export const validatePasswordChange = newPassword => {
  if (!newPassword || newPassword.trim() === '') {
    return { valid: false, message: 'New password is required' };
  }
  if (newPassword.length < 6) {
    return { valid: false, message: 'New password must be at least 6 characters long' };
  }
  if (!newPassword.match(/[A-Z]/)) {
    return { valid: false, message: 'New password must contain at least one uppercase letter' };
  }
  if (!newPassword.match(/[a-z]/)) {
    return { valid: false, message: 'New password must contain at least one lowercase letter' };
  }
  if (!newPassword.match(/[0-9]/)) {
    return { valid: false, message: 'New password must contain at least one number' };
  }
  if (!newPassword.match(/[!@#$%^&*(),.?":{}|<>]/)) {
    return { valid: false, message: 'New password must contain at least one special character' };
  }
  return { valid: true, message: null };
};

export const validateComment = (content) => {
  if (!content || typeof content !== 'string') {
    return { valid: false, message: 'Comment content is required' };
  }
  const trimmed = content.trim();
  if (trimmed === '') {
    return { valid: false, message: 'Comment content is required' };
  }
  if (trimmed.length > 500) {
    return { valid: false, message: 'Comment must be less than 500 characters' };
  }
  return { valid: true, message: null };
};
