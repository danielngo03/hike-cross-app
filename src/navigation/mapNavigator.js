import React from 'react';
import { createStackNavigator } from '@react-navigation/stack';

import MapScreen from '../features/map/screens/mapScreen';
import PostDetailScreen from '../features/profile/screens/account/postDetailScreen';
import ProfileScreen from '../features/profile/screens/account/profileScreen';

const Stack = createStackNavigator();

const MapNavigator = () => {
  return (
    <Stack.Navigator
      initialRouteName="Map"
      screenOptions={{
        headerShown: false,
      }}
    >
      <Stack.Screen name="Map" component={MapScreen} />
      <Stack.Screen 
        name="Profile" 
        component={ProfileScreen}
        initialParams={{ userId: undefined }}
      />
      <Stack.Screen name="PostDetail" component={PostDetailScreen} />
    </Stack.Navigator>
  );
};

export default MapNavigator;
