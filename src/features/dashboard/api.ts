import { apiClient, request } from '@/shared/api/client';
import type { components } from '@/shared/api/schema';

/* Único punto de acceso a `/dashboard`, con los tipos generados por `pnpm gen:api`. */

type Schemas = components['schemas'];

/**
 * `pausedWords`: palabras en pausa (empezadas 2 o más niveles de inglés por encima del actual).
 * `levelExhausted`: ya no quedan palabras nuevas del nivel de inglés del usuario.
 */
export type DashboardTodayDto = Schemas['DashboardTodayDto'];
/** Propuesta de subir de nivel de inglés: el usuario domina el suyo. */
export type DashboardLevelUpDto = Schemas['DashboardLevelUpDto'];
export type DashboardUserDto = Schemas['DashboardUserDto'];
export type DashboardDto = Schemas['DashboardDto'];
export type DashboardVocabularyDto = Schemas['DashboardVocabularyDto'];

export function fetchDashboard(): Promise<DashboardDto> {
  return request(() => apiClient.GET('/api/v1/dashboard'));
}

/** `POST /me/level-up/dismiss` (204): "Ahora no" a la propuesta de subir de nivel. */
export { dismissLevelUp } from '@/features/profile/api';
