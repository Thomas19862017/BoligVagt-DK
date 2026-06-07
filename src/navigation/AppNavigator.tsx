// App-navigation: bundmenu (5 faner) som hovednavigation + root-stack til
// detalje-/sekundære skærme ovenpå. Alle tidligere skærme er bevaret.

import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import React from 'react';
import { Text } from 'react-native';

import { colors } from '../components/theme';
import { AddressFormScreen } from '../screens/AddressFormScreen';
import { BackupScreen } from '../screens/BackupScreen';
import { BbrDetailsScreen } from '../screens/BbrDetailsScreen';
import { DashboardScreen } from '../screens/DashboardScreen';
import { FindHubScreen } from '../screens/FindHubScreen';
import { FindNearMeScreen } from '../screens/FindNearMeScreen';
import { FollowedAddressesScreen } from '../screens/FollowedAddressesScreen';
import { ManualListingScreen } from '../screens/ManualListingScreen';
import { MatchesScreen } from '../screens/MatchesScreen';
import { MenuScreen } from '../screens/MenuScreen';
import { NotificationsScreen } from '../screens/NotificationsScreen';
import { SavedSearchesScreen } from '../screens/SavedSearchesScreen';
import { SearchFormScreen } from '../screens/SearchFormScreen';
import { SettingsScreen } from '../screens/SettingsScreen';
import { RootStackParamList, TabParamList } from './types';

const RootStack = createNativeStackNavigator<RootStackParamList>();
const Tab = createBottomTabNavigator<TabParamList>();

/** Lille emoji-ikon til en fane. */
function tabIcon(emoji: string) {
  return ({ color }: { color: string }) => (
    <Text style={{ fontSize: 18, color }}>{emoji}</Text>
  );
}

function MainTabs() {
  return (
    <Tab.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: colors.primary },
        headerTintColor: '#fff',
        headerTitleStyle: { fontWeight: '700' },
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarLabelStyle: { fontSize: 11 },
      }}
    >
      <Tab.Screen
        name="Hjem"
        component={DashboardScreen}
        options={{ title: 'BoligVagt DK', tabBarLabel: 'Hjem', tabBarIcon: tabIcon('🏠') }}
      />
      <Tab.Screen
        name="Drømmehuse"
        component={FollowedAddressesScreen}
        options={{ title: 'Mine drømmehuse', tabBarLabel: 'Drømmehuse', tabBarIcon: tabIcon('❤️') }}
      />
      <Tab.Screen
        name="Find"
        component={FindHubScreen}
        options={{ title: 'Find', tabBarLabel: 'Find', tabBarIcon: tabIcon('🔍') }}
      />
      <Tab.Screen
        name="Matches"
        component={MatchesScreen}
        options={{ title: 'Matches', tabBarLabel: 'Matches', tabBarIcon: tabIcon('⭐') }}
      />
      <Tab.Screen
        name="Menu"
        component={MenuScreen}
        options={{ title: 'Menu', tabBarLabel: 'Menu', tabBarIcon: tabIcon('☰') }}
      />
    </Tab.Navigator>
  );
}

export function AppNavigator() {
  return (
    <NavigationContainer>
      <RootStack.Navigator
        screenOptions={{
          headerStyle: { backgroundColor: colors.primary },
          headerTintColor: '#fff',
          headerTitleStyle: { fontWeight: '700' },
          contentStyle: { backgroundColor: colors.background },
        }}
      >
        <RootStack.Screen name="MainTabs" component={MainTabs} options={{ headerShown: false }} />
        <RootStack.Screen
          name="AddressForm"
          component={AddressFormScreen}
          options={{ title: 'Drømmehus' }}
        />
        <RootStack.Screen
          name="SavedSearches"
          component={SavedSearchesScreen}
          options={{ title: 'Søgninger' }}
        />
        <RootStack.Screen
          name="SearchForm"
          component={SearchFormScreen}
          options={{ title: 'Søgning' }}
        />
        <RootStack.Screen
          name="Settings"
          component={SettingsScreen}
          options={{ title: 'Indstillinger' }}
        />
        <RootStack.Screen
          name="Notifications"
          component={NotificationsScreen}
          options={{ title: 'Notifikationer' }}
        />
        <RootStack.Screen
          name="ManualListing"
          component={ManualListingScreen}
          options={{ title: 'Registrér bolig' }}
        />
        <RootStack.Screen name="Backup" component={BackupScreen} options={{ title: 'Backup' }} />
        <RootStack.Screen
          name="BbrDetails"
          component={BbrDetailsScreen}
          options={{ title: 'Ejendomsdata (BBR)' }}
        />
        <RootStack.Screen
          name="FindNearMe"
          component={FindNearMeScreen}
          options={{ title: 'Find nær mig' }}
        />
      </RootStack.Navigator>
    </NavigationContainer>
  );
}
