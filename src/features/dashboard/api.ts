import { apiClient, request } from '@/shared/api/client';
import type { components } from '@/shared/api/schema';

/* Único punto de acceso a `/dashboard`, con los tipos generados por `pnpm gen:api`. */

type Schemas = components['schemas'];

export type DashboardTodayDto = Schemas['DashboardTodayDto'];
export type DashboardDto = Schemas['DashboardDto'];
export type DashboardUserDto = Schemas['DashboardUserDto'];
export type DashboardVocabularyDto = Schemas['DashboardVocabularyDto'];

export function fetchDashboard(): Promise<DashboardDto> {
  return request(() => apiClient.GET('/api/v1/dashboard'));
}
