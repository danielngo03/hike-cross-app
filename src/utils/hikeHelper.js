export const getVisibilityIcon = (visibility) => {
  switch (visibility) {
    case 'public':
      return 'earth';
    case 'followers':
      return 'people';
    case 'private':
      return 'lock-closed';
    default:
      return 'earth';
  }
};

export const sortCommentsByDate = (comments) => {
  return [...comments].sort((a, b) => {
    const aTime = a.createdAt?.toDate ? a.createdAt.toDate().getTime() : 
                  (a.createdAt?.seconds ? a.createdAt.seconds * 1000 : 0);
    const bTime = b.createdAt?.toDate ? b.createdAt.toDate().getTime() : 
                  (b.createdAt?.seconds ? b.createdAt.seconds * 1000 : 0);
    return bTime - aTime;
  });
};

