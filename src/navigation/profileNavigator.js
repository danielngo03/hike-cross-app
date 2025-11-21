import React from 'react';
import { createStackNavigator } from '@react-navigation/stack';

import ProfileScreen from '../features/profile/screens/account/profileScreen';
import EditProfileScreen from '../features/profile/screens/account/editProfileScreen';
import PostDetailScreen from '../features/profile/screens/account/postDetailScreen';
import PeopleScreen from '../features/profile/screens/account/peopleScreen';
import SettingsScreen from '../features/profile/screens/setting/settingsScreen';
import ChangePasswordScreen from '../features/profile/screens/setting/changePasswordScreen';
import DevicesScreen from '../features/profile/screens/setting/devicesScreen';

const Stack = createStackNavigator();

const ProfileNavigator = () => {
  return (
    <Stack.Navigator
      initialRouteName="Profile"
      screenOptions={{
        headerShown: false,
      }}
    >
      <Stack.Screen 
        name="Profile" 
        component={ProfileScreen}
        initialParams={{ userId: undefined }}
      />
      <Stack.Screen name="EditProfile" component={EditProfileScreen} />
      <Stack.Screen name="PostDetail" component={PostDetailScreen} />
      <Stack.Screen name="People" component={PeopleScreen} />
      <Stack.Screen name="Settings" component={SettingsScreen} />
      <Stack.Screen name="ChangePassword" component={ChangePasswordScreen} />
      <Stack.Screen name="Devices" component={DevicesScreen} />
    </Stack.Navigator>
  );
};

export default ProfileNavigator;
