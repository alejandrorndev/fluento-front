import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAchievementsReceived } from '@/features/achievements/queries';
import { invalidateDashboard } from '@/features/dashboard/queries';
import { invalidateStats } from '@/features/gamification/queries';
import type { ApiError } from '@/shared/api/api-error';
import {
  answerStoryQuestion,
  decideStory,
  fetchStories,
  fetchStory,
  fetchStoryRun,
  startStoryRun,
  type StoryAnswerResultDto,
  type StoryDecisionResultDto,
  type StoryDetailDto,
  type StoryRunDto,
  type StorySummaryDto,
} from './api';

export const storiesQueryKey = ['stories'] as const;
export const storyQueryKey = (slug: string) => ['story', slug] as const;
export const storyRunQueryKey = (id: string) => ['story-run', id] as const;

/** Las historias con lo recomendado y los finales descubiertos. */
export function useStories() {
  return useQuery<StorySummaryDto[], ApiError>({
    queryKey: storiesQueryKey,
    queryFn: fetchStories,
  });
}

/** Resumen de una historia con sus finales descubiertos. */
export function useStory(slug: string) {
  return useQuery<StoryDetailDto, ApiError>({
    queryKey: storyQueryKey(slug),
    queryFn: () => fetchStory(slug),
  });
}

/**
 * Lectura para retomarla al recargar. Se guarda en la caché con lo que responde el servidor y no se
 * vuelve a pedir sola, para no pisar el nodo recién decidido.
 */
export function useStoryRun(id: string | null) {
  return useQuery<StoryRunDto, ApiError>({
    queryKey: storyRunQueryKey(id ?? ''),
    queryFn: () => fetchStoryRun(id ?? ''),
    enabled: id !== null,
    staleTime: Infinity,
    refetchOnWindowFocus: false,
  });
}

/** Crea una lectura nueva ("Empezar a leer" o "Leer otra vez"); abandona la abierta si la había. */
export function useStartStoryRun(slug: string) {
  const queryClient = useQueryClient();
  return useMutation<StoryRunDto, ApiError, void>({
    mutationFn: () => startStoryRun(slug),
    onSuccess: (run) => queryClient.setQueryData(storyRunQueryKey(run.id), run),
  });
}

/** Responde la pregunta del nodo. Los puntos se suman al total solo al llegar a un final. */
export function useAnswerStoryQuestion(runId: string) {
  const queryClient = useQueryClient();
  return useMutation<StoryAnswerResultDto, ApiError, string>({
    mutationFn: (optionId) => answerStoryQuestion(runId, { optionId }),
    onSuccess: (result, optionId) =>
      queryClient.setQueryData<StoryRunDto>(storyRunQueryKey(runId), (run) =>
        run
          ? {
              ...run,
              answer: {
                optionId,
                correct: result.correct,
                correctOptionId: result.correctOptionId,
                correctAnswer: result.correctAnswer,
                explanationEs: result.explanationEs,
              },
              questions: run.questions + 1,
              correctAnswers: run.correctAnswers + (result.correct ? 1 : 0),
            }
          : run,
      ),
  });
}

/**
 * Toma una decisión. La lectura en caché avanza al siguiente nodo (para retomarla al recargar).
 * Al llegar a un final cambian los puntos, el panel, la lista y los finales de la historia; los
 * logros ganados se avisan con un toast.
 */
export function useDecideStory(runId: string) {
  const queryClient = useQueryClient();
  const achievementsReceived = useAchievementsReceived();
  return useMutation<StoryDecisionResultDto, ApiError, string>({
    mutationFn: (optionId) => decideStory(runId, { optionId }),
    onSuccess: (result) => {
      queryClient.setQueryData<StoryRunDto>(storyRunQueryKey(runId), (run) =>
        run
          ? {
              ...run,
              node: result.node,
              answer: null,
              status: result.finished ? 'completed' : run.status,
            }
          : run,
      );
      if (!result.finished) return;
      void invalidateStats(queryClient);
      void invalidateDashboard(queryClient);
      void queryClient.invalidateQueries({ queryKey: storiesQueryKey });
      void queryClient.invalidateQueries({ queryKey: ['story'] });
      achievementsReceived(result.newAchievements);
    },
  });
}
