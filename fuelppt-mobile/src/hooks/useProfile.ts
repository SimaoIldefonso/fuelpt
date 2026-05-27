import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../services/api';

export function useProfile() {
  return useQuery({
    queryKey: ['profile'],
    queryFn: async () => {
      const { data } = await api.get('/api/v1/user/profile');
      return data;
    },
    staleTime: 5 * 60_000,
  });
}

export function useUpdateProfile() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (updates: Record<string, any>) =>
      api.put('/api/v1/user/profile', updates),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['profile'] }),
  });
}

export function useUpdatePreferences() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (updates: Record<string, any>) =>
      api.put('/api/v1/user/preferences', updates),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['profile'] }),
  });
}

export function useUpdatePin() {
  return useMutation({
    mutationFn: (payload: { current_pin: string; new_pin: string }) =>
      api.post('/api/v1/auth/change-pin', payload),
  });
}
