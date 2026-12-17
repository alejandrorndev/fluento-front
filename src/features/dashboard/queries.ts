import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import type { ApiError } from '@/shared/api/api-error';
import { dismissLevelUp, fetchDashboard, type DashboardDto } from './api';

export const dashboardQueryKey = ['dashboard'] as const;

/** Panel del inicio. Cambia al estudiar: entonces se invalida a mano (`invalidateDashboard`). */
export function useDashboard() {
  return useQuery<DashboardDto, ApiError>({
    queryKey: dashboardQueryKey,
    queryFn: fetchDashboard,
  });
}

export function invalidateDashboard(queryClient: QueryClient): Promise<void> {
  return queryClient.invalidateQueries({ queryKey: dashboardQueryKey });
}

/** Quita la propuesta de subir de nivel del panel en caché (al aceptarla o descartarla). */
export function hideLevelUp(queryClient: QueryClient): void {
  queryClient.setQueryData<DashboardDto>(dashboardQueryKey, (dashboard) =>
    dashboard ? { ...dashboard, levelUp: null } : dashboard,
  );
}

/**
 * "Ahora no" a la propuesta de subir de nivel: se oculta al momento y luego se vuelve a pedir el
 * panel (si el back falló, la propuesta reaparece).
 */
export function useDismissLevelUp() {
  const queryClient = useQueryClient();
  return useMutation<void, ApiError, void>({
    mutationFn: dismissLevelUp,
    onMutate: () => hideLevelUp(queryClient),
    onSettled: () => invalidateDashboard(queryClient),
  });
}
