import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';

export type BiologicalSex = 'male' | 'female' | 'prefer_not_to_say';
export type Somatotype = 'ectomorph' | 'mesomorph' | 'endomorph';
export type MetabolismSpeed = 'fast' | 'normal' | 'slow';
export type Goal = 'muscle_gain' | 'fat_loss' | 'recomposition' | 'maintain';
export type SurplusStrategy = 'aggressive' | 'moderate' | 'conservative';
export type ActivityLevel = 'sedentary' | 'light' | 'moderate' | 'very' | 'extreme';

interface OnboardingState {
  // Personal
  name: string;
  birthDate: string | null;          // ISO string YYYY-MM-DD
  biologicalSex: BiologicalSex | null;
  pin: string;

  // Body
  weight: number | null;             // kg
  height: number | null;             // cm
  bodyFatPct: number | null;         // % optional

  // Phenotype
  somatotype: Somatotype | null;
  metabolismSpeed: MetabolismSpeed | null;

  // Lifestyle
  activityLevel: ActivityLevel | null;
  goal: Goal | null;
  surplusStrategy: SurplusStrategy;

  // Dietary
  dietaryRestrictions: string[];
  mealsPerDay: number;

  // Flow state
  hasCompletedOnboarding: boolean;

  // Actions
  updateField: <K extends keyof Omit<OnboardingState, 'updateField' | 'reset' | 'completeOnboarding'>>(
    field: K,
    value: OnboardingState[K]
  ) => void;
  completeOnboarding: () => void;
  reset: () => void;
}

const initialState: Omit<OnboardingState, 'updateField' | 'completeOnboarding' | 'reset'> = {
  name: '',
  birthDate: null,
  biologicalSex: null,
  pin: '',
  weight: null,
  height: null,
  bodyFatPct: null,
  somatotype: null,
  metabolismSpeed: null,
  activityLevel: null,
  goal: null,
  surplusStrategy: 'moderate',
  dietaryRestrictions: [],
  mealsPerDay: 4,
  hasCompletedOnboarding: false,
};

export const useOnboardingStore = create<OnboardingState>()(
  persist(
    (set) => ({
      ...initialState,
      updateField: (field, value) => set((state) => ({ ...state, [field]: value })),
      completeOnboarding: () => set({ hasCompletedOnboarding: true }),
      reset: () => set(initialState),
    }),
    {
      name: '@fuelpt_onboarding',
      storage: createJSONStorage(() => AsyncStorage),
    }
  )
);
