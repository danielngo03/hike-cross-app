import React, { useState, useEffect, useRef } from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { CommonActions } from '@react-navigation/native';
import Icon from 'react-native-vector-icons/Ionicons';
import { StyleSheet, View, Text, Image } from 'react-native';
import { getCurrentUser } from '../../utils/authHelper';
import { getUserById } from '../../data/remote/repositories/userRepository';
import { cacheAvatarToFile, getAvatarUri } from '../../utils/mediaCacheHelper';

import ProfileNavigator from '../../navigation/profileNavigator';
import SocialNavigator from '../../navigation/socialNavigator';
import HikeNavigator from '../../navigation/hikeNavigator';
import MapNavigator from '../../navigation/mapNavigator';

const Tab = createBottomTabNavigator();

export default function Layout() {
  const [userAvatar, setUserAvatar] = useState(null);

  useEffect(() => {
    loadUserAvatar();

    const intervalId = setInterval(() => {
      loadUserAvatar();
    }, 5000);

    return () => clearInterval(intervalId);
  }, []);

  const loadUserAvatar = async () => {
    const currentUser = getCurrentUser();
    if (currentUser) {
      try {
        const userData = await getUserById(currentUser.uid);
        if (userData?.photoUrl) {
          try {
            await cacheAvatarToFile(currentUser.uid, userData.photoUrl);
          } catch {}
          const resolved = await getAvatarUri(currentUser.uid, userData.photoUrl);
          if (resolved) {
            setUserAvatar(resolved);
          } else {
            setUserAvatar(null);
          }
        } else {
          setUserAvatar(null);
        }
      } catch (error) {
        setUserAvatar(null);
      }
    }
  };

  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarShowLabel: false,
        tabBarStyle: ((route) => {
          const routeName = route.name;
          if (routeName === 'Record') {
            return { display: 'none' };
          }
          return styles.tabBar;
        })(route),
        tabBarIcon: ({ focused }) => {
          let iconName;
          let label;

          if (route.name === 'Home') {
            iconName = focused ? 'home' : 'home-outline';
            label = 'Home';
          } else if (route.name === 'Maps') {
            iconName = focused ? 'map' : 'map-outline';
            label = 'Maps';
          } else if (route.name === 'Record') {
            iconName = focused ? 'radio-button-on' : 'radio-button-on-outline';
            label = 'Record';
          } else if (route.name === 'Profile') {
            label = 'Menu';
            return (
              <View style={styles.tabItem}>
                {userAvatar ? (
                  <Image
                    source={{ uri: userAvatar }}
                    style={[
                      styles.avatarIcon,
                      focused && styles.avatarIconActive
                    ]}
                    key={userAvatar}
                  />
                ) : (
                  <Icon
                    name={focused ? 'person' : 'person-outline'}
                    size={focused ? 28 : 26}
                    color={focused ? '#000000' : '#6B7280'}
                  />
                )}
                <Text
                  numberOfLines={1}
                  style={[
                    styles.tabLabel,
                    focused ? styles.tabLabelActive : styles.tabLabelInactive
                  ]}
                >
                  {label}
                </Text>
              </View>
            );
          }

          const iconColor = focused ? '#000000' : '#6B7280';
          const iconSize = focused ? 28 : 26;

          return (
            <View style={styles.tabItem}>
              <Icon name={iconName} size={iconSize} color={iconColor} />
              <Text
                numberOfLines={1}
                style={[
                  styles.tabLabel,
                  focused ? styles.tabLabelActive : styles.tabLabelInactive
                ]}
              >
                {label}
              </Text>
            </View>
          );
        },
      })}
    >
      <Tab.Screen name="Home" component={SocialNavigator} />
      <Tab.Screen name="Maps" component={MapNavigator} />
      <Tab.Screen name="Record" component={HikeNavigator} />
      <Tab.Screen 
        name="Profile" 
        component={ProfileNavigator}
        listeners={({ navigation }) => ({
          tabPress: (e) => {
            navigation.navigate('Profile', { userId: undefined });
          },
        })}
      />
    </Tab.Navigator>
  );
}

const styles = StyleSheet.create({
  tabBar: {
    height: 90,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 0.5,
    borderTopColor: '#E5E7EB',
    paddingTop: 20,
    paddingBottom: 10,
    paddingHorizontal: 12,
  },
  tabItem: {
    alignItems: 'center',
    justifyContent: 'center',
    flex: 1,
    gap: 4,
  },
  tabLabel: {
    fontSize: 10,
    marginTop: 1,
    fontWeight: '500',
    letterSpacing: -0.3,
  },
  tabLabelActive: {
    color: '#000000',
    fontWeight: '700',
  },
  tabLabelInactive: {
    color: '#6B7280',
  },
  avatarIcon: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 1.5,
    borderColor: '#E5E7EB',
  },
  avatarIconActive: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: '#000000',
  },
});
