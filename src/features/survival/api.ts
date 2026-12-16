import { apiClient, request } from '@/shared/api/client';
import type { ChoiceExerciseDto, WriteExerciseDto } from '@/features/study/api';
import type { components } from '@/shared/api/schema';

/* Único punto de acceso a `/survival` y `/survival-runs`, con los tipos generados por `pnpm gen:api`. */

type Schemas = components['schemas'];

/** `GET /survival`: desbloqueo, récord y partida abierta. */
export type SurvivalStatusDto = Schemas['SurvivalStatusDto'];
export type SurvivalRunDto = Schemas['SurvivalRunDto'];
/** Si la respuesta termina la partida, trae los logros que ganó (corte 9). */
export type SurvivalAnswerResultDto = Schemas['SurvivalAnswerResultDto'];
/** `POST /survival-runs/:id/abandon`: la partida terminada y los logros que ganó (corte 9). */
export type SurvivalAbandonResultDto = Schemas['SurvivalAbandonResultDto'];
export type SurvivalCorrectAnswerDto = Schemas['SurvivalCorrectAnswerDto'];
export type SurvivalRunStatus = SurvivalRunDto['status'];
/** `lost`: sin vidas · `cleared`: se acabaron las palabras · `abandoned`: el usuario la terminó. */
export type SurvivalFinishedReason = NonNullable<SurvivalRunDto['finishedReason']>;
/** Ejercicio vigente: el mismo `ExerciseDto` (choice/write) de la sesión de estudio, con su pista. */
export type SurvivalExerciseDto = ChoiceExerciseDto | WriteExerciseDto;
/** Cuerpo de `POST /survival-runs/:id/answers`: el mismo de la sesión de estudio. */
export type SurvivalAnswerBody = Schemas['SubmitAnswerDto'];

/** Códigos de error de Supervivencia que la interfaz trata aparte. */
export const SurvivalErrorCode = {
  Locked: 'SURVIVAL_LOCKED',
  RunNotFound: 'SURVIVAL_RUN_NOT_FOUND',
  RunFinished: 'SURVIVAL_RUN_FINISHED',
  ExerciseAlreadyAnswered: 'EXERCISE_ALREADY_ANSWERED',
  ValidationError: 'VALIDATION_ERROR',
} as const;

const runPath = (id: string) => ({ params: { path: { id } } }) as const;

export function fetchSurvivalStatus(): Promise<SurvivalStatusDto> {
  return request(() => apiClient.GET('/api/v1/survival'));
}

/** Crea una partida, o devuelve la que ya estaba abierta. */
export function startSurvivalRun(): Promise<SurvivalRunDto> {
  return request(() => apiClient.POST('/api/v1/survival-runs'));
}

export function fetchSurvivalRun(id: string): Promise<SurvivalRunDto> {
  return request(() => apiClient.GET('/api/v1/survival-runs/{id}', runPath(id)));
}

export function submitSurvivalAnswer(
  runId: string,
  body: SurvivalAnswerBody,
): Promise<SurvivalAnswerResultDto> {
  return request(() =>
    apiClient.POST('/api/v1/survival-runs/{id}/answers', {
      ...runPath(runId),
      body,
    }),
  );
}

export function abandonSurvivalRun(id: string): Promise<SurvivalAbandonResultDto> {
  return request(() => apiClient.POST('/api/v1/survival-runs/{id}/abandon', runPath(id)));
}
