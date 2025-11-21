const BACKGROUND_COLORS = [
  '#FF6B6B', '#4ECDC4', '#45B7D1', '#96CEB4', '#FFEAA7',
  '#DDA0DD', '#98D8C8', '#F7DC6F', '#BB8FCE', '#85C1E9',
  '#F8C471', '#82E0AA', '#F1948A', '#85C1E9', '#D7BDE2'
];

export const generateDefaultAvatarUrl = (email) => {
  const firstLetter = email.charAt(0).toUpperCase();
  const backgroundColor = getAvatarBackgroundColor(email);
  return `https://ui-avatars.com/api/?name=${firstLetter}&background=${backgroundColor.replace('#', '')}&color=fff&size=200&format=png`;
};

export const getAvatarBackgroundColor = (email) => {
  let hash = 0;
  for (let i = 0; i < email.length; i++) {
    hash = email.charCodeAt(i) + ((hash << 5) - hash);
  }
  const index = Math.abs(hash) % BACKGROUND_COLORS.length;
  return BACKGROUND_COLORS[index];
};
