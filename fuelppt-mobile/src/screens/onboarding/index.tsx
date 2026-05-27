import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { View, useColorScheme } from 'react-native';

import { WelcomeScreen } from './Welcome';
import { PersonalDataScreen } from './PersonalData';
import { BodyMetricsScreen } from './BodyMetrics';
import { SomatotypeScreen } from './Somatotype';
import { ActivityLevelScreen } from './ActivityLevel';
import { GoalScreen } from './Goal';
import { DietaryPrefsScreen } from './DietaryPrefs';
import { ResultsScreen } from './Results';

export type OnboardingStackParamList = {
  Welcome: undefined;
  PersonalData: undefined;
  BodyMetrics: undefined;
  Somatotype: undefined;
  ActivityLevel: undefined;
  Goal: undefined;
  DietaryPrefs: undefined;
  Results: undefined;
};

const Stack = createNativeStackNavigator<OnboardingStackParamList>();

function ProgressBar({ progress }: { progress: number }) {
  const isDark = useColorScheme() === 'dark';
  return (
    <View style={{ height: 4, backgroundColor: isDark ? '#333' : '#E5E5EA', width: '100%' }}>
      <View style={{ height: '100%', backgroundColor: '#1D9E75', width: `${progress * 100}%` }} />
    </View>
  );
}

export function OnboardingNavigator() {
  const isDark = useColorScheme() === 'dark';
  const bgColor = isDark ? '#000' : '#fff';
  const textColor = isDark ? '#fff' : '#000';

  const commonOptions = {
    headerStyle: { backgroundColor: bgColor },
    headerTintColor: textColor,
    headerShadowVisible: false,
    headerBackTitleVisible: false,
    title: '',
  };

  return (
    <Stack.Navigator screenOptions={commonOptions}>
      <Stack.Screen
        name="Welcome"
        component={WelcomeScreen}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="PersonalData"
        component={PersonalDataScreen}
        options={{ headerBottom: () => <ProgressBar progress={1 / 7} /> }}
      />
      <Stack.Screen
        name="BodyMetrics"
        component={BodyMetricsScreen}
        options={{ headerBottom: () => <ProgressBar progress={2 / 7} /> }}
      />
      <Stack.Screen
        name="Somatotype"
        component={SomatotypeScreen}
        options={{ headerBottom: () => <ProgressBar progress={3 / 7} /> }}
      />
      <Stack.Screen
        name="ActivityLevel"
        component={ActivityLevelScreen}
        options={{ headerBottom: () => <ProgressBar progress={4 / 7} /> }}
      />
      <Stack.Screen
        name="Goal"
        component={GoalScreen}
        options={{ headerBottom: () => <ProgressBar progress={5 / 7} /> }}
      />
      <Stack.Screen
        name="DietaryPrefs"
        component={DietaryPrefsScreen}
        options={{ headerBottom: () => <ProgressBar progress={6 / 7} /> }}
      />
      <Stack.Screen
        name="Results"
        component={ResultsScreen}
        options={{ headerShown: false }}
      />
    </Stack.Navigator>
  );
}
