import React from 'react';
import { createStackNavigator } from '@react-navigation/stack';

import LoginScreen from '../features/auth/screens/loginScreen';
import RegisterScreen from '../features/auth/screens/registerScreen';
import ForgotPasswordScreen from '../features/auth/screens/forgotPasswordScreen';

const Stack = createStackNavigator();

const AuthNavigator = () => {
  return (
    <Stack.Navigator
      initialRouteName="Login"
      screenOptions={{
        headerShown: false,
      }}
    >
      <Stack.Screen name="Login" component={LoginScreen} />
      <Stack.Screen name="Register" component={RegisterScreen} />
      <Stack.Screen name="ForgotPassword" component={ForgotPasswordScreen} />
    </Stack.Navigator>
  );
};

export default AuthNavigator;
