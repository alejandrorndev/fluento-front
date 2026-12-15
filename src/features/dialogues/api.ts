import { apiClient, request } from '@/shared/api/client';
import type { components } from '@/shared/api/schema';

/* Único punto de acceso a `/dialogues` y `/dialogue-runs`. */

type Schemas = components['schemas'];

export type DialogueCharacterDto = Schemas['DialogueCharacterDto'];
export type DialogueSummaryDto = Schemas['DialogueSummaryDto'];
export type DialogueDetailDto = Schemas['DialogueDetailDto'];
export type DialogueChoiceDto = Schemas['DialogueChoiceDto'];
export type DialogueNodeDto = Schemas['DialogueNodeDto'];
export type DialogueRunDto = Schemas['DialogueRunDto'];
export type DialogueChoiceBody = Schemas['SubmitDialogueChoiceDto'];
export type DialogueRunSummaryDto = Schemas['DialogueRunSummaryDto'];
export type DialogueTurnResultDto = Schemas['DialogueTurnResultDto'];
export type DashboardDialogueNextDto = Schemas['DashboardDialogueNextDto'];
export type DashboardDialoguesDto = Schemas['DashboardDialoguesDto'];
export type DialogueCategory = DialogueSummaryDto['category'];
export type DialogueQuality = DialogueTurnResultDto['quality'];
export type DialogueRunStatus = DialogueRunDto['status'];

/** Códigos de error de Diálogos que la interfaz trata aparte. */
export const DialogueErrorCode = {
  NotFound: 'DIALOGUE_NOT_FOUND',
  RunNotFound: 'DIALOGUE_RUN_NOT_FOUND',
  RunFinished: 'DIALOGUE_RUN_FINISHED',
  ValidationError: 'VALIDATION_ERROR',
} as const;

const slugPath = (slug: string) => ({ params: { path: { slug } } }) as const;
const runPath = (id: string) => ({ params: { path: { id } } }) as const;

export function fetchDialogues(): Promise<DialogueSummaryDto[]> {
  return request(() => apiClient.GET('/api/v1/dialogues'));
}

export function fetchDialogue(slug: string): Promise<DialogueDetailDto> {
  return request(() => apiClient.GET('/api/v1/dialogues/{slug}', slugPath(slug)));
}

/** Empieza una partida; si había otra abierta de este diálogo, el back la abandona. */
export function startDialogueRun(slug: string): Promise<DialogueRunDto> {
  return request(() => apiClient.POST('/api/v1/dialogues/{slug}/runs', slugPath(slug)));
}

export function fetchDialogueRun(id: string): Promise<DialogueRunDto> {
  return request(() => apiClient.GET('/api/v1/dialogue-runs/{id}', runPath(id)));
}

export function submitDialogueChoice(
  runId: string,
  body: DialogueChoiceBody,
): Promise<DialogueTurnResultDto> {
  return request(() =>
    apiClient.POST('/api/v1/dialogue-runs/{id}/choices', { ...runPath(runId), body }),
  );
}
