import React from 'react';
import { View } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createStackNavigator } from '@react-navigation/stack';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../utils/theme';

import HomeScreen from '../screens/HomeScreen';
import DiscoverScreen from '../screens/DiscoverScreen';
import AddSongScreen from '../screens/AddSongScreen';
import FavoritesScreen from '../screens/FavoritesScreen';
import ProfileScreen from '../screens/ProfileScreen';
import SongDetailScreen from '../screens/SongDetailScreen';
import BrowserScreen from '../screens/BrowserScreen';
import MiniPlayer from '../components/MiniPlayer';
import { usePlayer } from '../store/PlayerContext';

const Tab = createBottomTabNavigator();
const Stack = createStackNavigator();

function TabsWithPlayer() {
  const { currentSong } = usePlayer();
  return (
    <View style={{ flex: 1 }}>
      <Tab.Navigator
        screenOptions={({ route }) => ({
          headerShown: false,
          tabBarActiveTintColor: COLORS.primary,
          tabBarInactiveTintColor: COLORS.textTertiary,
          tabBarStyle: {
            backgroundColor: COLORS.surface,
            borderTopColor: COLORS.border,
            borderTopWidth: 0.5,
            paddingBottom: 6,
            paddingTop: 6,
            height: 60,
          },
          tabBarLabelStyle: { fontSize: 10, marginTop: 2 },
          tabBarIcon: ({ color, size }) => {
            const icons = {
              Accueil: 'home',
              Découvrir: 'cloud-download',
              Ajouter: 'add-circle',
              Favoris: 'heart',
              Profil: 'person',
            };
            return <Ionicons name={icons[route.name] || 'ellipse'} size={22} color={color} />;
          },
        })}
      >
        <Tab.Screen name="Accueil" component={HomeScreen} />
        <Tab.Screen name="Découvrir" component={DiscoverScreen} />
        <Tab.Screen name="Ajouter" component={AddSongScreen} />
        <Tab.Screen name="Favoris" component={FavoritesScreen} />
        <Tab.Screen name="Profil" component={ProfileScreen} />
      </Tab.Navigator>
      {currentSong && <MiniPlayer />}
    </View>
  );
}

export default function MainNavigator() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="Tabs" component={TabsWithPlayer} />
      <Stack.Screen
        name="SongDetail"
        component={SongDetailScreen}
        options={{ presentation: 'modal' }}
      />
      <Stack.Screen name="Navigateur" component={BrowserScreen} />
    </Stack.Navigator>
  );
}
