import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../services/api';

export interface Food {
  id: string;
  name: string;
  brand: string | null;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  category: string | null;
  serving_size_g: number | null;
  source: string;
}

export interface FoodCreate {
  name: string;
  brand?: string;
  calories_per_100g: number;
  protein_per_100g: number;
  carbs_per_100g: number;
  fat_per_100g: number;
}

export function useRecentFoods() {
  return useQuery({
    queryKey: ['foods', 'recent'],
    queryFn: async () => {
      const { data } = await api.get<Food[]>('/api/v1/foods/recent');
      return data;
    },
    staleTime: 60_000,
  });
}

export function useFoodSearch(query: string) {
  return useQuery({
    queryKey: ['foods', 'search', query],
    queryFn: async () => {
      if (query.trim().length < 2) return [];
      const { data } = await api.get<Food[]>('/api/v1/foods/', {
        params: { query },
      });
      return data;
    },
    enabled: query.trim().length >= 2,
    staleTime: 30_000,
  });
}

export function useCreateFood() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (newFood: FoodCreate) => {
      const { data } = await api.post<Food>('/api/v1/foods/', newFood);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['foods'] });
    },
  });
}
