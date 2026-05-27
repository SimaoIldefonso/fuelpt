import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';

interface AuthState {
  token: string | null;
  userId: string | null;
  userName: string | null;
  isAuthenticated: boolean;
  setToken: (token: string, userId: string, userName: string) => void;
  clearToken: () => void;
  loadFromStorage: () => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      token: null,
      userId: null,
      userName: null,
      isAuthenticated: false,

      setToken: (token, userId, userName) => {
        set({ token, userId, userName, isAuthenticated: true });
      },

      clearToken: () => {
        set({ token: null, userId: null, userName: null, isAuthenticated: false });
      },

      loadFromStorage: () => {
        // No-op: Zustand persist rehydrates automatically from AsyncStorage.
      },
    }),
    {
      name: '@fuelpt_auth',
      storage: createJSONStorage(() => AsyncStorage),
    },
  ),
);
