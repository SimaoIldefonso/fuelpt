import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../services/api';
import { useNutritionStore } from '../store/nutritionStore';

const MEAL_LABELS: Record<string, string> = {
  breakfast: 'Pequeno-almoço',
  lunch: 'Almoço',
  snack1: 'Lanches',
  dinner: 'Jantar',
};

const MEAL_ORDER = ['breakfast', 'lunch', 'snack1', 'dinner'];

export interface MealItem {
  id: string;
  food_id: string;
  food_name: string;
  quantity_grams: number;
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  fiber_g: number;
}

export interface MealData {
  id: string | null;
  meal_type: string;
  name: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  items: MealItem[];
}

export interface DashboardData {
  calories: { consumed: number; goal: number; burned: number; adjustedGoal: number | null };
  macros: {
    protein: { consumed: number; goal: number };
    carbs: { consumed: number; goal: number };
    fats: { consumed: number; goal: number };
  };
  meals: MealData[];
  streakDays: number;
  proteinTargetMet: boolean;
  calorieTargetMet: boolean;
  activity: {
    activeCalories: number;
    steps: number;
    hrv: number | null;
    restingHR: number | null;
  } | null;
  coachAlerts: Array<{ content: string; created_at: string }>;
}

async function fetchTodayDashboard(): Promise<DashboardData> {
  const { data } = await api.get('/api/v1/dashboard/today');
  const s = data.summary;

  // Build meal slots: always show 4 types, merging logged data in
  const loggedByType: Record<string, any> = {};
  for (const m of data.meals ?? []) {
    loggedByType[m.meal_type] = m;
  }

  const meals: MealData[] = MEAL_ORDER.map((type) => {
    const logged = loggedByType[type];
    return {
      id: logged?.id ?? null,
      meal_type: type,
      name: MEAL_LABELS[type] ?? type,
      calories: logged?.total_calories ?? 0,
      protein: logged?.total_protein ?? 0,
      carbs: logged?.total_carbs ?? 0,
      fat: logged?.total_fat ?? 0,
      items: logged?.items ?? [],
    };
  });

  const act = data.activity;

  return {
    calories: {
      consumed: s.total_calories,
      goal: s.target_calories ?? 0,
      burned: s.calories_burned ?? 0,
      adjustedGoal: s.adjusted_target_calories ?? null,
    },
    macros: {
      protein: { consumed: s.total_protein, goal: s.target_protein ?? 0 },
      carbs: { consumed: s.total_carbs, goal: s.target_carbs ?? 0 },
      fats: { consumed: s.total_fat, goal: s.target_fat ?? 0 },
    },
    meals,
    streakDays: data.streak_days ?? 0,
    proteinTargetMet: s.protein_target_met ?? false,
    calorieTargetMet: s.calorie_target_met ?? false,
    activity: act
      ? {
          activeCalories: act.active_calories_burned ?? 0,
          steps: act.steps ?? 0,
          hrv: act.hrv_ms ?? null,
          restingHR: act.resting_heart_rate ?? null,
        }
      : null,
    coachAlerts: data.coach_alerts ?? [],
  };
}

export function useTodayDashboard() {
  const setSummary = useNutritionStore((s) => s.setSummary);

  return useQuery({
    queryKey: ['dashboard', 'today'],
    queryFn: async () => {
      const data = await fetchTodayDashboard();
      setSummary({
        calories: { consumed: data.calories.consumed, goal: data.calories.goal },
        macros: data.macros,
      });
      return data;
    },
    staleTime: 60_000,
    refetchOnWindowFocus: true,
  });
}

export function useAddMealItem() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      mealId,
      foodId,
      quantityGrams,
    }: {
      mealId: string;
      foodId: string;
      quantityGrams: number;
    }) => {
      const { data } = await api.post(`/api/v1/meals/${mealId}/items`, {
        food_id: foodId,
        quantity_grams: quantityGrams,
      });
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['dashboard', 'today'] });
    },
  });
}

export function useCreateMeal() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (mealType: string) => {
      const today = new Date().toISOString().split('T')[0];
      const { data } = await api.post('/api/v1/meals', {
        meal_type: mealType,
        meal_date: today,
      });
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['dashboard', 'today'] });
    },
  });
}
