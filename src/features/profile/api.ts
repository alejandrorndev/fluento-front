import { apiClient, request } from '@/shared/api/client';
import type { components } from '@/shared/api/schema';

/* Único punto de acceso a `PATCH /me`, con los tipos generados por `pnpm gen:api`. */

type Schemas = components['schemas'];

export type MeDto = Schemas['MeDto'];
export type UpdateMeDto = Schemas['UpdateMeDto'];
/** Niveles que se pueden elegir (los que tienen contenido). */
export type ChoosableLevel = NonNullable<UpdateMeDto['cefrLevel']>;

/** Guarda el nivel elegido por el usuario. Aplica desde la siguiente sesión. */
export function updateLevel(cefrLevel: ChoosableLevel): Promise<MeDto> {
  return request(() => apiClient.PATCH('/api/v1/me', { body: { cefrLevel } }));
}
