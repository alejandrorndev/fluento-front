import { apiClient, request } from '@/shared/api/client';
import type { components } from '@/shared/api/schema';

/* Único punto de acceso a `/grammar`. */

type Schemas = components['schemas'];

export type GrammarLessonSummaryDto = Schemas['GrammarLessonSummaryDto'];
export type GrammarLessonStatus = GrammarLessonSummaryDto['status'];
export type GrammarTableDto = Schemas['GrammarTableDto'];
export type GrammarExampleDto = Schemas['GrammarExampleDto'];
export type GrammarLessonDto = Schemas['GrammarLessonDto'];
export type GrammarTokenDto = Schemas['GrammarTokenDto'];
export type GrammarChoiceExerciseDto = Schemas['GrammarChoiceExerciseDto'];
export type GrammarOrderExerciseDto = Schemas['GrammarOrderExerciseDto'];
export type GrammarExerciseDto = GrammarChoiceExerciseDto | GrammarOrderExerciseDto;
export type GrammarAttemptDto = Schemas['GrammarAttemptDto'];
export type GrammarAnswerDto = Schemas['GrammarAnswerDto'];
export type GrammarAnswerResultDto = Schemas['GrammarAnswerResultDto'];
export type GrammarExerciseResultDto = Schemas['GrammarExerciseResultDto'];
export type GrammarAttemptResultDto = Schemas['GrammarAttemptResultDto'];
export type DashboardGrammarDto = Schemas['DashboardGrammarDto'];

/** Códigos de error de Gramática que la interfaz trata aparte. */
export const GrammarErrorCode = {
  LessonLocked: 'GRAMMAR_LESSON_LOCKED',
  LessonNotFound: 'GRAMMAR_LESSON_NOT_FOUND',
  AttemptSubmitted: 'GRAMMAR_ATTEMPT_SUBMITTED',
  AttemptNotFound: 'GRAMMAR_ATTEMPT_NOT_FOUND',
  ExerciseAlreadyAnswered: 'EXERCISE_ALREADY_ANSWERED',
} as const;

const attemptPath = (id: string) => ({ params: { path: { id } } });

export function fetchGrammarLessons(): Promise<GrammarLessonSummaryDto[]> {
  return request(() => apiClient.GET('/api/v1/grammar/lessons'));
}

export function fetchGrammarLesson(slug: string): Promise<GrammarLessonDto> {
  return request(() =>
    apiClient.GET('/api/v1/grammar/lessons/{slug}', {
      params: { path: { slug } },
    }),
  );
}

/** Crea un intento o, si había uno abierto en la lección, devuelve ese con lo ya respondido. */
export function startGrammarAttempt(slug: string): Promise<GrammarAttemptDto> {
  return request(() =>
    apiClient.POST('/api/v1/grammar/lessons/{slug}/attempts', {
      params: { path: { slug } },
    }),
  );
}

/** Un intento del usuario con sus respuestas guardadas, para reanudarlo. */
export function fetchGrammarAttempt(attemptId: string): Promise<GrammarAttemptDto> {
  return request(() => apiClient.GET('/api/v1/grammar/attempts/{id}', attemptPath(attemptId)));
}

/** Guarda y corrige una respuesta; sus puntos se suman al total en ese momento. */
export function answerGrammarExercise(
  attemptId: string,
  body: GrammarAnswerDto,
): Promise<GrammarAnswerResultDto> {
  return request(() =>
    apiClient.POST('/api/v1/grammar/attempts/{id}/answers', {
      ...attemptPath(attemptId),
      body,
    }),
  );
}

/**
 * Termina el intento con las respuestas ya guardadas (cuerpo vacío): calcula el puntaje, desbloquea
 * la siguiente y suma solo el bono de primera aprobación.
 */
export function submitGrammarAttempt(attemptId: string): Promise<GrammarAttemptResultDto> {
  return request(() =>
    apiClient.POST('/api/v1/grammar/attempts/{id}/submit', {
      ...attemptPath(attemptId),
      body: {},
    }),
  );
}
