import { useState, useEffect, useCallback } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '../services/api';
import {
  requestHealthKitPermissions,
  syncHealthKitData,
  shouldSync,
} from '../services/healthkit';

interface LatestActivity {
  active_calories_burned: number;
  basal_calories_burned: number;
  steps: number;
  hrv_ms: number | null;
  resting_heart_rate: number | null;
  workouts: any[];
  log_date: string;
}

export function useHealthKitSync() {
  const [isSyncing, setIsSyncing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const sync = useCallback(async (force = false) => {
    if (!force && !shouldSync(10)) return;

    setIsSyncing(true);
    setError(null);
    try {
      const granted = await requestHealthKitPermissions();
      if (!granted) return;
      await syncHealthKitData(new Date());
    } catch (err: any) {
      setError(err?.message ?? 'Erro ao sincronizar HealthKit');
    } finally {
      setIsSyncing(false);
    }
  }, []);

  // Auto-sync on mount if enough time has passed
  useEffect(() => {
    sync();
  }, []);

  return { sync, isSyncing, error };
}

export function useLatestActivity() {
  return useQuery<LatestActivity | null>({
    queryKey: ['healthkit', 'latest'],
    queryFn: async () => {
      try {
        const { data } = await api.get('/api/v1/healthkit/latest');
        return data;
      } catch {
        return null;
      }
    },
    staleTime: 5 * 60_000,
  });
}
