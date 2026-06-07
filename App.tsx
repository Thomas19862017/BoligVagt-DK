// Appens rod. Pakker hele appen ind i:
//   * SafeAreaProvider  – respekterer "notch"/statusbar
//   * AppProvider       – delt app-state (data + lokal storage)
//   * AppNavigator      – skærm-navigation

import { StatusBar } from 'expo-status-bar';
import React from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { AppProvider } from './src/context/AppContext';
import { AppNavigator } from './src/navigation/AppNavigator';

export default function App() {
  return (
    <SafeAreaProvider>
      <AppProvider>
        <StatusBar style="light" />
        <AppNavigator />
      </AppProvider>
    </SafeAreaProvider>
  );
}
