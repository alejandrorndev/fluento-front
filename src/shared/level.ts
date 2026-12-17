import { ApiError, errorDetail } from '@/shared/api/api-error';
import type { components } from '@/shared/api/schema';

/** Nivel de inglés del MCER (A1…C2). */
export type CefrLevel = components['schemas']['MeDto']['cefrLevel'];

const CEFR_LEVELS: readonly string[] = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];

function isCefrLevel(value: unknown): value is CefrLevel {
  return typeof value === 'string' && CEFR_LEVELS.includes(value);
}

/**
 * Nivel de inglés del usuario con el que un contenido de `contentLevel` se desbloquea (se abre como
 * reto): el anterior al del contenido. Es lo que manda el back en
 * `CONTENT_LEVEL_LOCKED.details.requiredLevel`. `null` si no hay nivel anterior (A1 nunca se bloquea).
 */
export function unlockLevelFor(contentLevel: string): CefrLevel | null {
  const index = CEFR_LEVELS.indexOf(contentLevel);
  const previous = index > 0 ? CEFR_LEVELS[index - 1] : undefined;
  return isCefrLevel(previous) ? previous : null;
}

/**
 * "Se desbloquea al llegar a B1": el mismo texto en las listas y en el detalle. Con
 * `lowercase`, empieza en minúscula (para ir dentro de una etiqueta accesible).
 */
export function unlockText(requiredLevel: string | null, { lowercase = false } = {}): string {
  const text = requiredLevel
    ? `Se desbloquea al llegar a ${requiredLevel}`
    : 'Todavía está bloqueado';
  return lowercase ? text.charAt(0).toLowerCase() + text.slice(1) : text;
}

/** Ruta del examen de nivel de inglés. */
export const PLACEMENT_PATH = '/placement';

/** Dónde se ve y se cambia el nivel de inglés (Ajustes → Nivel de inglés). */
export const LEVEL_SETTINGS_PATH = '/settings';

/** Estado de un contenido frente al nivel de inglés del usuario. */
export type LevelState = components['schemas']['WordDto']['levelState'];

/** Error 403 de contenido por encima del nivel de inglés del usuario. */
export const CONTENT_LEVEL_LOCKED = 'CONTENT_LEVEL_LOCKED';

/** `true` si el error es un 403 `CONTENT_LEVEL_LOCKED`. */
export function isContentLevelLocked(error: unknown): boolean {
  return error instanceof ApiError && error.code === CONTENT_LEVEL_LOCKED;
}

/**
 * Nivel con el que se desbloquea un contenido según un error `CONTENT_LEVEL_LOCKED`
 * (`details.requiredLevel`), o `null` si el error es otro o no lo trae.
 */
export function contentLockedLevel(error: unknown): CefrLevel | null {
  if (!isContentLevelLocked(error)) return null;
  return errorDetail(error, 'requiredLevel', isCefrLevel);
}
