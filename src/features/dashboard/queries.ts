import { useQuery, type QueryClient } from '@tanstack/react-query';
import type { ApiError } from '@/shared/api/api-error';
import { fetchDashboard, type DashboardDto } from './api';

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
