import { useQuery } from '@tanstack/react-query';
import { api } from '../services/api';

export interface SleepEntry {
  date: string;
  hours: number;
  score: number;
  hrv_ms: number | null;
  label: 'Excelente' | 'Bom' | 'Razoável' | 'Fraco';
}

export function useSleepTrend(days = 7) {
  return useQuery<SleepEntry[]>({
    queryKey: ['sleep', 'trend', days],
    queryFn: async () => {
      const { data } = await api.get(`/api/v1/sleep/trend?days=${days}`);
      return data;
    },
    staleTime: 15 * 60_000,
  });
}

export function useLatestSleep() {
  return useQuery<SleepEntry | null>({
    queryKey: ['sleep', 'latest'],
    queryFn: async () => {
      try {
        const { data } = await api.get('/api/v1/sleep/latest');
        return data;
      } catch {
        return null;
      }
    },
    staleTime: 15 * 60_000,
  });
}
