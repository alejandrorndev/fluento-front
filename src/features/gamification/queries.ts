import { useQuery, type QueryClient } from '@tanstack/react-query';
import type { ApiError } from '@/shared/api/api-error';
import { fetchStats, type MeStatsDto } from './api';

export const statsQueryKey = ['me', 'stats'] as const;

/**
 * Puntos, nivel y racha del usuario. Se marcan como frescos un rato: solo cambian al estudiar,
 * y entonces se invalidan a mano (`invalidateStats`).
 */
export function useStats() {
  return useQuery<MeStatsDto, ApiError>({
    queryKey: statsQueryKey,
    queryFn: fetchStats,
    staleTime: 60 * 1000,
  });
}

/** Tras responder o completar una sesión: los totales del servidor cambiaron. */
export function invalidateStats(queryClient: QueryClient): Promise<void> {
  return queryClient.invalidateQueries({ queryKey: statsQueryKey });
}
