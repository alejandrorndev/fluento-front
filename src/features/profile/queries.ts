import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { DashboardDto } from '@/features/dashboard/api';
import { dashboardQueryKey, invalidateDashboard } from '@/features/dashboard/queries';
import { topicsQueryKey, wordsQueryPrefix } from '@/features/vocabulary/queries';
import type { ApiError } from '@/shared/api/api-error';
import { updateLevel, type ChoosableLevel, type MeDto } from './api';

/**
 * Guarda el nivel. El panel se actualiza al momento con la respuesta (la bienvenida desaparece sin
 * esperar) y luego se vuelven a pedir el panel, los temas y las palabras: las nuevas dependen del nivel.
 */
export function useUpdateLevel() {
  const queryClient = useQueryClient();
  return useMutation<MeDto, ApiError, ChoosableLevel>({
    mutationFn: updateLevel,
    onSuccess: (me) => {
      queryClient.setQueryData<DashboardDto>(dashboardQueryKey, (dashboard) =>
        dashboard ? { ...dashboard, user: { ...dashboard.user, ...me } } : dashboard,
      );
      void invalidateDashboard(queryClient);
      void queryClient.invalidateQueries({ queryKey: topicsQueryKey });
      void queryClient.invalidateQueries({ queryKey: wordsQueryPrefix });
    },
  });
}
