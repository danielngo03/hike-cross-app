import React from 'react';
import { createStackNavigator } from '@react-navigation/stack';

import RecordScreen from '../features/hike/screens/recordScreen';
import SaveActivityScreen from '../features/hike/screens/saveActivityScreen';
import HikeCalendarScreen from '../features/hike/screens/hikeCalendarScreen';

const Stack = createStackNavigator();

const HikeNavigator = () => {
  return (
    <Stack.Navigator
      initialRouteName="Record"
      screenOptions={{
        headerShown: false,
      }}
    >
      <Stack.Screen name="Record" component={RecordScreen} />
      <Stack.Screen name="SaveActivityScreen" component={SaveActivityScreen} />
      <Stack.Screen name="HikeCalendar" component={HikeCalendarScreen} />
    </Stack.Navigator>
  );
};

export default HikeNavigator;
