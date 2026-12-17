import { sendVoid } from '@/features/auth/api';
import { apiClient, request } from '@/shared/api/client';
import type { components } from '@/shared/api/schema';

/* Único punto de acceso a `PATCH /me` y al "Ahora no" de la subida de nivel. */

type Schemas = components['schemas'];

/** De dónde salió el nivel del usuario. */
export type LevelSource = Schemas['LevelSource'];

export type MeDto = Schemas['MeDto'];
export type UpdateMeDto = Schemas['UpdateMeDto'];
/** Niveles del MCER (A1–C2). */
export type CefrLevel = Schemas['MeDto']['cefrLevel'];
/** Niveles que se pueden elegir (los que tienen contenido). */
export type ChoosableLevel = NonNullable<UpdateMeDto['cefrLevel']>;

/** Guarda el nivel elegido por el usuario (origen `manual`). Aplica desde la siguiente sesión. */
export function updateLevel(cefrLevel: ChoosableLevel): Promise<MeDto> {
  return request(() => apiClient.PATCH('/api/v1/me', { body: { cefrLevel } }));
}

/** `POST /me/level-up/dismiss` (204): "Ahora no" a la propuesta de subir de nivel. */
export function dismissLevelUp(): Promise<void> {
  return sendVoid(() => apiClient.POST('/api/v1/me/level-up/dismiss'));
}
