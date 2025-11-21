import React from 'react';
import { createStackNavigator } from '@react-navigation/stack';

import SocialScreen from '../features/social/screens/socialScreen';
import SearchScreen from '../features/social/screens/searchScreen';
import ProfileScreen from '../features/profile/screens/account/profileScreen';
import PostDetailScreen from '../features/profile/screens/account/postDetailScreen';
import PeopleScreen from '../features/profile/screens/account/peopleScreen';
import NotificationScreen from '../features/social/screens/notificationScreen';

const Stack = createStackNavigator();

const SocialNavigator = () => {
  return (
    <Stack.Navigator
      initialRouteName="Social"
      screenOptions={{
        headerShown: false,
      }}
    >
      <Stack.Screen name="Social" component={SocialScreen} />
      <Stack.Screen name="Search" component={SearchScreen} />
      <Stack.Screen 
        name="Profile" 
        component={ProfileScreen}
        initialParams={{ userId: undefined }}
      />
      <Stack.Screen name="PostDetail" component={PostDetailScreen} />
      <Stack.Screen name="People" component={PeopleScreen} />
      <Stack.Screen name="Notifications" component={NotificationScreen} />
    </Stack.Navigator>
  );
};

export default SocialNavigator;
