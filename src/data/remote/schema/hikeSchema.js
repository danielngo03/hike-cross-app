import { serverTimestamp } from '@react-native-firebase/firestore';

export const HikeScheduleSchema = {
  userId: '',
  startPoint: {
    name: '',
    latitude: 0,
    longitude: 0,
  },
  destinationPoint: {
    name: '',
    latitude: 0,
    longitude: 0,
  },
  distance: 0,
  duration: 0,
  scheduledDate: null,
  reminderTime: 'none',
  parkingLocation: {
    name: '',
    latitude: 0,
    longitude: 0,
  },
  status: 'scheduled',
  completedHikeId: null,
  createdAt: serverTimestamp(),
  updatedAt: serverTimestamp(),
};

export const HikeSchema = {
  userId: '',
  title: '',
  description: '',
  coverImage: '',
  gallery: [
    {
      type: '',
      uri: '',
      tags: [],
    },
  ],
  trackingSegments: [],
  distance: 0,
  duration: '',
  difficulty: '',
  visibility: '',
  tags: [],
  scheduleId: null,
  likes: [],
  comments: [
    {
      userId: '',
      content: '',
      createdAt: null,
    },
  ],
  createdAt: serverTimestamp(),
  updatedAt: serverTimestamp(),
  completedAt: null,
};
