export const validateEmail = (email) => {
    if (!email || email.trim() === '') {
        return { valid: false, message: 'Email is required' };
    }
    if (!email.match(/^[^\s@]+@[^\s@]+\.[^\s@]+$/)) {
        return { valid: false, message: 'Invalid email address' };
    }
    return { valid: true, message: null };
};

export const validatePasswordLogin = (password) => {
  if (!password || password.trim() === '') {
    return { valid: false, message: 'Password is required' };
  }
  return { valid: true, message: null };
};

export const validatePasswordRegister = (password) => {
  if (!password || password.trim() === '') {
    return { valid: false, message: 'Password is required' };
  }
  if (password.length < 6) {
    return { valid: false, message: 'Password must be at least 6 characters long' };
  }
  if (!password.match(/[A-Z]/)) {
    return { valid: false, message: 'Password must contain at least one uppercase letter' };
  }
  if (!password.match(/[a-z]/)) {
    return { valid: false, message: 'Password must contain at least one lowercase letter' };
  }
  if (!password.match(/[0-9]/)) {
    return { valid: false, message: 'Password must contain at least one number' };
  }
  if (!password.match(/[!@#$%^&*(),.?":{}|<>]/)) {
    return { valid: false, message: 'Password must contain at least one special character' };
  }
  return { valid: true, message: null };
};
