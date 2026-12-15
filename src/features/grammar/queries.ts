import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAchievementsReceived } from '@/features/achievements/queries';
import { invalidateDashboard } from '@/features/dashboard/queries';
import { invalidateStats } from '@/features/gamification/queries';
import type { ApiError } from '@/shared/api/api-error';
import {
  fetchGrammarLesson,
  fetchGrammarLessons,
  startGrammarAttempt,
  submitGrammarAttempt,
  type GrammarAttemptDto,
  type GrammarAttemptResultDto,
  type GrammarLessonDto,
  type GrammarLessonSummaryDto,
  type SubmitGrammarAttemptBody,
} from './api';

export const grammarLessonsQueryKey = ['grammar-lessons'] as const;
export const grammarLessonQueryKey = (slug: string) => ['grammar-lesson', slug] as const;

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

/** Crea un intento nuevo de la lección (cada "Practicar" o "Repetir" baraja otra vez). */
export function useStartGrammarAttempt(slug: string) {
  const queryClient = useQueryClient();
  return useMutation<GrammarAttemptDto, ApiError, void>({
    mutationFn: () => startGrammarAttempt(slug),
    onError: () => {
      // Si el back dice que está bloqueada, la lección se vuelve a pedir y muestra el bloqueo.
      void queryClient.invalidateQueries({ queryKey: grammarLessonQueryKey(slug) });
    },
  });
}

type SubmitVariables = { attemptId: string; body: SubmitGrammarAttemptBody };

/**
 * Envía las respuestas. Al corregir cambian los puntos (cabecera y panel), el estado y el mejor
 * puntaje de las lecciones y, si se aprobó, la siguiente queda desbloqueada. Los logros ganados
 * (`newAchievements`) se avisan con un toast.
 */
export function useSubmitGrammarAttempt() {
  const queryClient = useQueryClient();
  const achievementsReceived = useAchievementsReceived();
  return useMutation<GrammarAttemptResultDto, ApiError, SubmitVariables>({
    mutationFn: ({ attemptId, body }) => submitGrammarAttempt(attemptId, body),
    onSuccess: (result) => {
      void invalidateStats(queryClient);
      void invalidateDashboard(queryClient);
      void queryClient.invalidateQueries({ queryKey: grammarLessonsQueryKey });
      void queryClient.invalidateQueries({ queryKey: ['grammar-lesson'] });
      achievementsReceived(result.newAchievements ?? []);
    },
  });
}
