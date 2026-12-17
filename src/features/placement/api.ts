import { sendVoid } from '@/features/auth/api';
import type { MeDto } from '@/features/profile/api';
import { ApiError, errorDetail, isString } from '@/shared/api/api-error';
import { apiClient, request } from '@/shared/api/client';
import type { components } from '@/shared/api/schema';

/* Único punto de acceso a `/placement` (examen de nivel, fase 7.3), con los tipos generados. */

type Schemas = components['schemas'];

export type PlacementResultDto = Schemas['PlacementResultDto'];
/** Niveles que mide el examen (A1–B2). */
export type PlacementLevel = PlacementResultDto['level'];
export type PlacementSuggestion = PlacementResultDto['suggestion'];
export type PlacementOptionDto = Schemas['PlacementOptionDto'];
/** Un ítem del examen, sin la respuesta. `audioText` nunca se muestra: se lee con la voz. */
export type PlacementItemDto = Schemas['PlacementItemDto'];
export type PlacementSkill = PlacementItemDto['skill'];
export type PlacementAttemptDto = Schemas['PlacementAttemptDto'];
export type PlacementAttemptStatus = PlacementAttemptDto['status'];
/** Etapa en curso de un intento abierto. */
export type PlacementStage = NonNullable<PlacementAttemptDto['stage']>;
/** Qué se decidió con el resultado. */
export type PlacementApplied = NonNullable<PlacementAttemptDto['applied']>;
/** El último intento terminado. */
export type PlacementLastResultDto = Schemas['PlacementLastResultDto'];
export type PlacementStatusDto = Schemas['PlacementStatusDto'];
export type StartPlacementDto = Schemas['StartPlacementAttemptDto'];
/** `optionId: null` = "No lo sé". */
export type PlacementAnswerDto = Schemas['PlacementAnswerDto'];
/** 200 al cerrar la etapa 1: trae los ítems de la etapa 2 en `items`. */
export type PlacementStageResultDto = Schemas['PlacementAnswerResultDto'];
/** `null` cuando el back responde 204 (respuesta guardada sin cambio de etapa). */
export type PlacementAnswerResultDto = PlacementStageResultDto | null;
export type ApplyPlacementDto = Schemas['ApplyPlacementDto'];

/** Códigos de error del examen que la interfaz trata aparte. */
export const PlacementErrorCode = {
  Cooldown: 'PLACEMENT_COOLDOWN',
  AttemptNotFound: 'PLACEMENT_ATTEMPT_NOT_FOUND',
  ItemNotInStage: 'PLACEMENT_ITEM_NOT_IN_STAGE',
  AlreadyAnswered: 'PLACEMENT_ALREADY_ANSWERED',
  Incomplete: 'PLACEMENT_INCOMPLETE',
  AlreadyApplied: 'PLACEMENT_ALREADY_APPLIED',
  /** 503: el banco de preguntas no está listo (al empezar o al responder). */
  Unavailable: 'PLACEMENT_UNAVAILABLE',
} as const;

/** Texto del 503 `PLACEMENT_UNAVAILABLE`. */
export const PLACEMENT_UNAVAILABLE_MESSAGE =
  'El examen no está disponible ahora. Inténtalo más tarde.';

/** Mensaje de un error del examen: el 503 con su texto propio; el resto, el del back. */
export function placementErrorMessage(error: ApiError): string {
  return error.code === PlacementErrorCode.Unavailable
    ? PLACEMENT_UNAVAILABLE_MESSAGE
    : error.message;
}

/** `details.canStartAt` de un 409 `PLACEMENT_COOLDOWN` (los detalles vienen como objeto). */
export function cooldownUntil(error: unknown): string | null {
  if (!(error instanceof ApiError) || error.code !== PlacementErrorCode.Cooldown) return null;
  return errorDetail(error, 'canStartAt', isString);
}

const attemptPath = (id: string) => ({ params: { path: { id } } });

export function fetchPlacementStatus(): Promise<PlacementStatusDto> {
  return request(() => apiClient.GET('/api/v1/placement/status'));
}

/** Empieza un intento (o devuelve el abierto). 409 `PLACEMENT_COOLDOWN` si aún no puede repetir. */
export function startPlacement(body: StartPlacementDto): Promise<PlacementAttemptDto> {
  return request(() => apiClient.POST('/api/v1/placement/attempts', { body }));
}

/** Estado para retomar: etapa, ítems de la etapa y cuáles ya se respondieron. */
export function fetchPlacementAttempt(id: string): Promise<PlacementAttemptDto> {
  return request(() => apiClient.GET('/api/v1/placement/attempts/{id}', attemptPath(id)));
}

/**
 * Guarda una respuesta. Con la última de la etapa 1 llegan los ítems de la etapa 2. Un intento que
 * ya no está abierto (terminado o abandonado) responde 404 `PLACEMENT_ATTEMPT_NOT_FOUND`.
 */
export async function answerPlacement(
  id: string,
  body: PlacementAnswerDto,
): Promise<PlacementAnswerResultDto> {
  let data: PlacementAnswerResultDto = null;
  await sendVoid(async () => {
    const result = await apiClient.POST('/api/v1/placement/attempts/{id}/answers', {
      ...attemptPath(id),
      body,
    });
    data = result.data ?? null;
    return result;
  });
  return data;
}

/**
 * Calcula el resultado (exige todas las respuestas: si no, 409 `PLACEMENT_INCOMPLETE` con
 * `details.answered` y `details.total`). Idempotente: sobre uno terminado devuelve el mismo; sobre
 * uno abandonado (caducado), 404 `PLACEMENT_ATTEMPT_NOT_FOUND`, como al responder.
 */
export function finishPlacement(id: string): Promise<PlacementResultDto> {
  return request(() => apiClient.POST('/api/v1/placement/attempts/{id}/finish', attemptPath(id)));
}

/**
 * Aplica (`accept: true`) o rechaza el resultado. Solo una vez por intento: 409
 * `PLACEMENT_ALREADY_APPLIED`, o `PLACEMENT_INCOMPLETE` si no está terminado.
 */
export function applyPlacement(id: string, body: ApplyPlacementDto): Promise<MeDto> {
  return request(() =>
    apiClient.POST('/api/v1/placement/attempts/{id}/apply', { ...attemptPath(id), body }),
  );
}
