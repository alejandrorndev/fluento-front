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
export type SubmitGrammarAttemptBody = Schemas['SubmitGrammarAttemptDto'];
export type GrammarExerciseResultDto = Schemas['GrammarExerciseResultDto'];
export type GrammarAttemptResultDto = Schemas['GrammarAttemptResultDto'];
export type DashboardGrammarDto = Schemas['DashboardGrammarDto'];

/** Códigos de error de Gramática que la interfaz trata aparte. */
export const GrammarErrorCode = {
  LessonLocked: 'GRAMMAR_LESSON_LOCKED',
  LessonNotFound: 'GRAMMAR_LESSON_NOT_FOUND',
  AttemptSubmitted: 'GRAMMAR_ATTEMPT_SUBMITTED',
} as const;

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

export function startGrammarAttempt(slug: string): Promise<GrammarAttemptDto> {
  return request(() =>
    apiClient.POST('/api/v1/grammar/lessons/{slug}/attempts', {
      params: { path: { slug } },
    }),
  );
}

export function submitGrammarAttempt(
  attemptId: string,
  body: SubmitGrammarAttemptBody,
): Promise<GrammarAttemptResultDto> {
  return request(() =>
    apiClient.POST('/api/v1/grammar/attempts/{id}/submit', {
      params: { path: { id: attemptId } },
      body,
    }),
  );
}
