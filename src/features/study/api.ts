import { apiClient, request } from '@/shared/api/client';
import type { components } from '@/shared/api/schema';

/* Único punto de acceso a `/study-sessions`, con los tipos generados por `pnpm gen:api`. */

type Schemas = components['schemas'];

/** Lleva los logros de la sesión: el cierre los guarda aquí para el resumen (corte 9). */
export type SessionSummaryDto = Schemas['SessionSummaryDto'] & {
  newAchievements?: CompleteSessionDto['newAchievements'];
};
export type StudySessionDto = Schemas['StudySessionDto'];
export type SessionProgressDto = Schemas['SessionProgressDto'];
/** `write`: primera letra, largo, palabras y la frase de ejemplo en español (si la hay). */
export type WriteHintDto = Schemas['WriteHintDto'];
/** `choice`: dos opciones incorrectas que se descartan. */
export type ChoiceHintDto = Schemas['ChoiceHintDto'];
export type ChoiceExerciseDto = Schemas['ChoiceExerciseDto'];
export type WriteExerciseDto = Schemas['WriteExerciseDto'];
/** Unión por `type` (`oneOf` con discriminador en el back). */
export type ExerciseDto = ChoiceExerciseDto | WriteExerciseDto;
export type PresentationDto = Schemas['PresentationDto'];
export type ExerciseResultDto = Schemas['ExerciseResultDto'];
export type AnswerResultDto = Schemas['AnswerResultDto'];
export type CompleteSessionDto = Schemas['CompleteSessionResponseDto'];
export type CreateStudySessionBody = Schemas['CreateStudySessionDto'];
/** `daily` (por defecto): la sesión del día. `extra`: hasta 10 palabras nuevas más, sin mirar el cupo diario. */
export type StudySessionMode = NonNullable<CreateStudySessionBody['mode']>;

/** Códigos de error de la sesión de estudio que la interfaz trata aparte (spec 5.3). */
export const StudyErrorCode = {
  NothingToStudy: 'NOTHING_TO_STUDY',
  SessionNotFound: 'SESSION_NOT_FOUND',
  ExerciseAlreadyAnswered: 'EXERCISE_ALREADY_ANSWERED',
  SessionAlreadyCompleted: 'SESSION_ALREADY_COMPLETED',
  SessionNotFinished: 'SESSION_NOT_FINISHED',
  ValidationError: 'VALIDATION_ERROR',
} as const;

/**
 * Crea una sesión, o devuelve la que ya estaba abierta (y entonces el back ignora el tema y el modo).
 * Solo se envía lo que se da: la sesión del día sale con el cuerpo de siempre (`mode` es `daily` por defecto).
 */
export function startStudySession({
  topicId,
  mode,
}: CreateStudySessionBody = {}): Promise<StudySessionDto> {
  const body: CreateStudySessionBody = {};
  if (topicId) body.topicId = topicId;
  if (mode === 'extra') body.mode = mode;
  return request(() => apiClient.POST('/api/v1/study-sessions', { body }));
}

export function fetchStudySession(id: string): Promise<StudySessionDto> {
  return request(() => apiClient.GET('/api/v1/study-sessions/{id}', { params: { path: { id } } }));
}

export function submitAnswer(
  sessionId: string,
  exerciseId: string,
  answer: string,
): Promise<AnswerResultDto> {
  return request(() =>
    apiClient.POST('/api/v1/study-sessions/{id}/answers', {
      params: { path: { id: sessionId } },
      body: { exerciseId, answer },
    }),
  );
}

export function completeStudySession(id: string): Promise<CompleteSessionDto> {
  return request(() =>
    apiClient.POST('/api/v1/study-sessions/{id}/complete', { params: { path: { id } } }),
  );
}
