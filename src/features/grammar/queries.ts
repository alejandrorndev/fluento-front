import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import type { ApiError } from '@/shared/api/api-error';
import { useProgressUpdate } from '@/shared/progress/use-progress-update';
import {
  answerGrammarExercise,
  fetchGrammarAttempt,
  fetchGrammarLesson,
  fetchGrammarLessons,
  startGrammarAttempt,
  submitGrammarAttempt,
  type GrammarAnswerDto,
  type GrammarAnswerResultDto,
  type GrammarAttemptDto,
  type GrammarAttemptResultDto,
  type GrammarLessonDto,
  type GrammarLessonSummaryDto,
} from './api';

export const grammarLessonsQueryKey = ['grammar-lessons'] as const;
export const grammarLessonQueryKey = (slug: string) => ['grammar-lesson', slug] as const;

/** El estado, el mejor puntaje y el intento abierto (`openAttemptId`) de las lecciones cambiaron. */
function invalidateLessons(queryClient: QueryClient) {
  void queryClient.invalidateQueries({ queryKey: grammarLessonsQueryKey });
  void queryClient.invalidateQueries({ queryKey: ['grammar-lesson'] });
}

/** Las 12 lecciones con su estado. */
export function useGrammarLessons() {
  return useQuery<GrammarLessonSummaryDto[], ApiError>({
    queryKey: grammarLessonsQueryKey,
    queryFn: fetchGrammarLessons,
  });
}

/** Explicación, tabla y ejemplos de una lección (403 si está bloqueada). */
export function useGrammarLesson(slug: string) {
  return useQuery<GrammarLessonDto, ApiError>({
    queryKey: grammarLessonQueryKey(slug),
    queryFn: () => fetchGrammarLesson(slug),
  });
}

/**
 * "Practicar" o "Repetir": crea un intento (baraja otra vez) o, si había uno abierto en la
 * lección, el back devuelve ese con lo ya respondido.
 */
export function useStartGrammarAttempt(slug: string) {
  const queryClient = useQueryClient();
  return useMutation<GrammarAttemptDto, ApiError, void>({
    mutationFn: () => startGrammarAttempt(slug),
    onSuccess: () => invalidateLessons(queryClient),
    onError: () => {
      // Si el back dice que está bloqueada, la lección se vuelve a pedir y muestra el bloqueo.
      void queryClient.invalidateQueries({ queryKey: grammarLessonQueryKey(slug) });
    },
  });
}

/** "Continuar": trae el intento abierto con sus respuestas guardadas (`GET /grammar/attempts/:id`). */
export function useResumeGrammarAttempt() {
  return useMutation<GrammarAttemptDto, ApiError, string>({
    mutationFn: (attemptId) => fetchGrammarAttempt(attemptId),
  });
}

type AnswerVariables = { attemptId: string; body: GrammarAnswerDto };

/**
 * Guarda y corrige una respuesta. Sus puntos ya quedan sumados (corte 5.1): se ponen al día los
 * totales y el panel, y se avisan la racha del día y los logros (`useProgressUpdate`).
 */
export function useAnswerGrammarExercise() {
  const queryClient = useQueryClient();
  const progressUpdate = useProgressUpdate();
  return useMutation<GrammarAnswerResultDto, ApiError, AnswerVariables>({
    mutationFn: ({ attemptId, body }) => answerGrammarExercise(attemptId, body),
    onSuccess: (response) => {
      invalidateLessons(queryClient);
      progressUpdate(response.progress);
    },
  });
}

/**
 * Termina el intento. Cambian el estado y el mejor puntaje de las lecciones y, si se aprobó, la
 * siguiente queda desbloqueada. El bono, la racha y los logros llegan en `progress`.
 */
export function useSubmitGrammarAttempt() {
  const queryClient = useQueryClient();
  const progressUpdate = useProgressUpdate();
  return useMutation<GrammarAttemptResultDto, ApiError, string>({
    mutationFn: (attemptId) => submitGrammarAttempt(attemptId),
    onSuccess: (result) => {
      invalidateLessons(queryClient);
      // `progress.newAchievements` es el mismo `newAchievements`: se avisa una sola vez.
      progressUpdate(result.progress);
    },
  });
}
