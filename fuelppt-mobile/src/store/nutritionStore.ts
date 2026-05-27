import { create } from 'zustand';

export interface NutritionSummary {
  calories: {
    consumed: number;
    goal: number;
  };
  macros: {
    protein: { consumed: number; goal: number };
    carbs: { consumed: number; goal: number };
    fats: { consumed: number; goal: number };
  };
}

interface NutritionState {
  summary: NutritionSummary | null;
  setSummary: (summary: NutritionSummary) => void;
  resetSummary: () => void;
}

export const useNutritionStore = create<NutritionState>((set) => ({
  summary: null,
  setSummary: (summary) => set({ summary }),
  resetSummary: () => set({ summary: null }),
}));
