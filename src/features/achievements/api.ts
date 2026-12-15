import { apiClient, request } from '@/shared/api/client';
import type { components } from '@/shared/api/schema';

/* Único punto de acceso a `/achievements`. */

type Schemas = components['schemas'];

/** Logro tal como llega en `newAchievements` de las acciones. */
export type AchievementDto = Schemas['AchievementDto'];
export type AchievementProgressDto = Schemas['AchievementProgressDto'];
export type AchievementItemDto = Schemas['AchievementItemDto'];
/** `GET /api/v1/achievements`: los ítems vienen en el orden del catálogo. */
export type AchievementsDto = Schemas['AchievementsDto'];
export type DashboardAchievementsDto = Schemas['DashboardAchievementsDto'];

export function fetchAchievements(): Promise<AchievementsDto> {
  return request(() => apiClient.GET('/api/v1/achievements'));
}
