import { apiClient, request } from '@/shared/api/client';
import type { components } from '@/shared/api/schema';

type Schemas = components['schemas'];
export type ListeningOptionDto = Schemas['ListeningOptionDto'];

/** `skipped`: dictado respondido con "No lo entendí" (texto vacío): ni acierto ni fallo. */
export type ListeningAnswerResultDto = Schemas['ListeningAnswerResultDto'];
/** `POST /answers`: la corrección (lo que queda en el ítem) más el `progress` acreditado (corte 5.1). */
export type ListeningAnswerResponseDto = Schemas['ListeningAnswerResponseDto'];
export type ListeningItemDto = Schemas['ListeningItemDto'];
/** `skipped`: dictados saltados; `wrong`: ni correctos ni saltados (los no respondidos cuentan). */
export type ListeningSummaryDto = Schemas['ListeningSummaryDto'];
export type ListeningSessionDto = Schemas['ListeningSessionDto'];
export type ListeningAnswerBody = Schemas['SubmitListeningAnswerDto'];
export type ListeningCompleteResultDto = Schemas['ListeningCompleteResultDto'];
export type DashboardListeningDto = Schemas['DashboardListeningDto'];
export type ListeningItemType = ListeningItemDto['type'];
export type ListeningSessionStatus = ListeningSessionDto['status'];

/* Único punto de acceso a `/listening`. */

/** Códigos de error de Escuchar que la interfaz trata aparte. */
export const ListeningErrorCode = {
  SessionNotFound: 'LISTENING_SESSION_NOT_FOUND',
  SessionFinished: 'LISTENING_SESSION_FINISHED',
  ItemAlreadyAnswered: 'LISTENING_ITEM_ALREADY_ANSWERED',
  NotEnoughWords: 'LISTENING_NOT_ENOUGH_WORDS',
  ValidationError: 'VALIDATION_ERROR',
} as const;

const sessionPath = (id: string) => ({ params: { path: { id } } });

/** Crea una sesión de 10 ítems; si había otra activa, el back la abandona. */
export function startListeningSession(): Promise<ListeningSessionDto> {
  return request(() => apiClient.POST('/api/v1/listening/sessions'));
}

export function fetchListeningSession(id: string): Promise<ListeningSessionDto> {
  return request(() => apiClient.GET('/api/v1/listening/sessions/{id}', sessionPath(id)));
}

export function answerListeningItem(
  sessionId: string,
  body: ListeningAnswerBody,
): Promise<ListeningAnswerResponseDto> {
  return request(() =>
    apiClient.POST('/api/v1/listening/sessions/{id}/answers', { ...sessionPath(sessionId), body }),
  );
}

export function completeListeningSession(sessionId: string): Promise<ListeningCompleteResultDto> {
  return request(() =>
    apiClient.POST('/api/v1/listening/sessions/{id}/complete', sessionPath(sessionId)),
  );
}
