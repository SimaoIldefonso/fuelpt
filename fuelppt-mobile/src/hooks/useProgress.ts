import { useQuery } from '@tanstack/react-query';
import { api } from '../services/api';

export function useWeekProgress() {
  return useQuery({
    queryKey: ['progress', 'week'],
    queryFn: async () => {
      const { data } = await api.get('/api/v1/dashboard/week');
      return data;
    },
    staleTime: 5 * 60_000,
  });
}

export function useMonthProgress() {
  return useQuery({
    queryKey: ['progress', 'month'],
    queryFn: async () => {
      const { data } = await api.get('/api/v1/dashboard/month');
      return data;
    },
    staleTime: 15 * 60_000,
  });
}
