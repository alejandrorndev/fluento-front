import { apiClient, request } from '@/shared/api/client';
import type { components } from '@/shared/api/schema';

type Schemas = components['schemas'];
export type ScoredWordDto = Schemas['ScoredWordDto'];
export type PronunciationItemDto = Schemas['PronunciationItemDto'];
export type PronunciationSessionDto = Schemas['PronunciationSessionDto'];
export type CreatePronunciationAttemptDto = Schemas['CreatePronunciationAttemptDto'];
export type PronunciationAttemptResultDto = Schemas['PronunciationAttemptResultDto'];
export type PronunciationSummaryDto = Schemas['PronunciationSummaryDto'];
export type PronunciationCompleteResultDto = Schemas['PronunciationCompleteResultDto'];
export type DashboardPronunciationDto = Schemas['DashboardPronunciationDto'];
export type PronunciationQuality = PronunciationAttemptResultDto['quality'];
export type PronunciationItemKind = PronunciationItemDto['kind'];
export type PronunciationSessionStatus = PronunciationSessionDto['status'];

/** Intentos por ítem (`gameConfig.pronunciation.maxAttempts`). */
export const MAX_ATTEMPTS = 3;

/* Único punto de acceso a `/pronunciation`. */

/** Códigos de error de Pronunciar que la interfaz trata aparte. */
export const PronunciationErrorCode = {
  SessionNotFound: 'PRONUNCIATION_SESSION_NOT_FOUND',
  SessionFinished: 'PRONUNCIATION_SESSION_FINISHED',
  NoAttemptsLeft: 'PRONUNCIATION_NO_ATTEMPTS_LEFT',
  NoContent: 'PRONUNCIATION_NO_CONTENT',
  ValidationError: 'VALIDATION_ERROR',
} as const;

const sessionPath = (id: string) => ({ path: { id } });

/** Crea una sesión de 8 ítems (5 palabras y 3 frases); la activa anterior queda abandonada. */
export function startPronunciationSession(): Promise<PronunciationSessionDto> {
  return request(() => apiClient.POST('/api/v1/pronunciation/sessions'));
}

export function fetchPronunciationSession(id: string): Promise<PronunciationSessionDto> {
  return request(() =>
    apiClient.GET('/api/v1/pronunciation/sessions/{id}', { params: sessionPath(id) }),
  );
}

/** Lo que oyó el navegador (1–5 alternativas); el back puntúa y devuelve el resultado. */
export function submitPronunciationAttempt(
  sessionId: string,
  body: CreatePronunciationAttemptDto,
): Promise<PronunciationAttemptResultDto> {
  return request(() =>
    apiClient.POST('/api/v1/pronunciation/sessions/{id}/attempts', {
      params: sessionPath(sessionId),
      body,
    }),
  );
}

/** "No puedo hablar ahora": el ítem queda saltado y sin puntos (idempotente). */
export function skipPronunciationItem(
  sessionId: string,
  itemId: string,
): Promise<PronunciationItemDto> {
  return request(() =>
    apiClient.POST('/api/v1/pronunciation/sessions/{id}/items/{itemId}/skip', {
      params: { path: { id: sessionId, itemId } },
    }),
  );
}

/** Se puede llamar en cualquier momento: los ítems sin intentos no suman. */
export function completePronunciationSession(id: string): Promise<PronunciationCompleteResultDto> {
  return request(() =>
    apiClient.POST('/api/v1/pronunciation/sessions/{id}/complete', {
      params: sessionPath(id),
    }),
  );
}
