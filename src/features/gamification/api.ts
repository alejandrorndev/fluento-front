import { apiClient, request } from '@/shared/api/client';
import type { components } from '@/shared/api/schema';

/* Único punto de acceso a `/me/stats`, con los tipos generados por `pnpm gen:api`. */

export type MeStatsDto = components['schemas']['MeStatsDto'];

export function fetchStats(): Promise<MeStatsDto> {
  return request(() => apiClient.GET('/api/v1/me/stats'));
}
