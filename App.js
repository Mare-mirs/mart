import 'react-native-gesture-handler';
import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { PlayerProvider } from './src/store/PlayerContext';
import { LibraryProvider } from './src/store/LibraryContext';
import MainNavigator from './src/navigation/MainNavigator';

export default function App() {
  return (
    <SafeAreaProvider>
      <LibraryProvider>
        <PlayerProvider>
          <NavigationContainer>
            <MainNavigator />
          </NavigationContainer>
          <StatusBar style="light" />
        </PlayerProvider>
      </LibraryProvider>
    </SafeAreaProvider>
  );
}
