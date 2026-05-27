import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../services/api';

export function useMealItems(mealId: string | undefined) {
  const queryClient = useQueryClient();

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['dashboard'] });
  };

  const editItem = useMutation({
    mutationFn: ({ itemId, qty }: { itemId: string; qty: number }) =>
      api.put(`/api/v1/meals/${mealId}/items/${itemId}`, { quantity_grams: qty }),
    onSuccess: invalidate,
  });

  const deleteItem = useMutation({
    mutationFn: (itemId: string) =>
      api.delete(`/api/v1/meals/${mealId}/items/${itemId}`),
    onSuccess: invalidate,
  });

  return { editItem, deleteItem };
}
