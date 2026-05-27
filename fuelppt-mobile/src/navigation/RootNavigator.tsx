import React, { useEffect, useState } from 'react';
import { View, ActivityIndicator } from 'react-native';
import { createStackNavigator } from '@react-navigation/stack';
import { useOnboardingStore } from '../store/onboardingStore';
import { useAuthStore } from '../store/authStore';
import { OnboardingNavigator } from '../screens/onboarding';
import { MainNavigator } from './MainNavigator';
import { LogScreen } from '../screens/Log';
import { LoginScreen } from '../screens/Login';

const Stack = createStackNavigator();

export function RootNavigator() {
  const [hydrated, setHydrated] = useState(false);

  const hasCompletedOnboarding = useOnboardingStore((s) => s.hasCompletedOnboarding);
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);

  useEffect(() => {
    // Wait for both stores to finish rehydrating from AsyncStorage
    const unsubOnboarding = useOnboardingStore.persist.onFinishHydration(() => {
      const unsubAuth = useAuthStore.persist.onFinishHydration(() => {
        setHydrated(true);
      });
      // If auth is already hydrated, trigger manually
      if (useAuthStore.persist.hasHydrated()) {
        setHydrated(true);
        unsubAuth();
      }
    });

    // If onboarding is already hydrated, check auth directly
    if (useOnboardingStore.persist.hasHydrated()) {
      unsubOnboarding();
      if (useAuthStore.persist.hasHydrated()) {
        setHydrated(true);
      } else {
        const unsubAuth = useAuthStore.persist.onFinishHydration(() => setHydrated(true));
        return () => unsubAuth();
      }
    }

    return () => unsubOnboarding();
  }, []);

  if (!hydrated) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" color="#1D9E75" />
      </View>
    );
  }

  if (!hasCompletedOnboarding) {
    return (
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        <Stack.Screen name="OnboardingFlow" component={OnboardingNavigator} />
      </Stack.Navigator>
    );
  }

  if (!isAuthenticated) {
    return (
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        <Stack.Screen name="Login" component={LoginScreen} />
      </Stack.Navigator>
    );
  }

  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="MainFlow" component={MainNavigator} />
      <Stack.Screen name="Log" component={LogScreen} options={{ presentation: 'modal' }} />
    </Stack.Navigator>
  );
}
