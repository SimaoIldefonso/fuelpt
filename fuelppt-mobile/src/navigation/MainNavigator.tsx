import React from 'react';
import {
  View,
  Pressable,
  StyleSheet,
  useColorScheme,
  Platform,
} from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { useNavigation } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';

import { TodayScreen } from '../screens/Today';
import { CoachScreen } from '../screens/Coach';
import { ProgressScreen } from '../screens/Progress';
import { ProfileScreen } from '../screens/Profile';

const Tab = createBottomTabNavigator();

function AddButton() {
  const navigation = useNavigation<any>();
  const isDark = useColorScheme() === 'dark';

  const handlePress = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    navigation.navigate('Log');
  };

  return (
    <Pressable
      onPress={handlePress}
      style={({ pressed }) => [
        styles.addButton,
        { opacity: pressed ? 0.8 : 1, transform: [{ scale: pressed ? 0.94 : 1 }] },
      ]}
      hitSlop={8}
    >
      <View style={styles.addButtonInner}>
        <Ionicons name="add" size={28} color="#FFF" />
      </View>
    </Pressable>
  );
}

export function MainNavigator() {
  const isDark = useColorScheme() === 'dark';

  const tabBarStyle = {
    backgroundColor: isDark ? '#1C1C1E' : '#FFFFFF',
    borderTopWidth: 0,
    height: Platform.OS === 'ios' ? 83 : 64,
    paddingBottom: Platform.OS === 'ios' ? 28 : 8,
    paddingTop: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: isDark ? 0.3 : 0.08,
    shadowRadius: 12,
    elevation: 8,
  };

  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarStyle,
        tabBarActiveTintColor: '#1D9E75',
        tabBarInactiveTintColor: isDark ? '#636366' : '#8E8E93',
        tabBarShowLabel: true,
        tabBarLabelStyle: { fontSize: 10, fontWeight: '500' },
      }}
    >
      <Tab.Screen
        name="Today"
        component={TodayScreen}
        options={{
          tabBarLabel: 'Hoje',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="today-outline" size={size} color={color} />
          ),
        }}
      />
      <Tab.Screen
        name="Progress"
        component={ProgressScreen}
        options={{
          tabBarLabel: 'Progresso',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="bar-chart-outline" size={size} color={color} />
          ),
        }}
      />
      <Tab.Screen
        name="AddTab"
        component={EmptyScreen}
        options={{
          tabBarLabel: '',
          tabBarIcon: () => null,
          tabBarButton: () => <AddButton />,
        }}
      />
      <Tab.Screen
        name="Coach"
        component={CoachScreen}
        options={{
          tabBarLabel: 'Coach',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="chatbubble-outline" size={size} color={color} />
          ),
        }}
      />
      <Tab.Screen
        name="Profile"
        component={ProfileScreen}
        options={{
          tabBarLabel: 'Perfil',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="person-outline" size={size} color={color} />
          ),
        }}
      />
    </Tab.Navigator>
  );
}

function EmptyScreen() {
  return <View style={{ flex: 1 }} />;
}

const styles = StyleSheet.create({
  addButton: {
    position: 'relative',
    top: -16,
    alignSelf: 'center',
    width: 56,
    height: 56,
    borderRadius: 28,
  },
  addButtonInner: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#1D9E75',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#1D9E75',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 8,
    elevation: 8,
  },
});
