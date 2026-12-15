import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ApiError } from '@/shared/api/api-error';
import { useProgressUpdate } from '@/shared/progress/use-progress-update';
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

/**
 * Crea una lectura nueva ("Empezar a leer", "Empezar de nuevo" o "Leer otra vez"); abandona la
 * abierta si la había. La lista y el detalle cambian de lectura en curso (`activeRunId`).
 */
export function useStartStoryRun(slug: string) {
  const queryClient = useQueryClient();
  return useMutation<StoryRunDto, ApiError, void>({
    mutationFn: () => startStoryRun(slug),
    onSuccess: (run) => {
      queryClient.setQueryData(storyRunQueryKey(run.id), run);
      void queryClient.invalidateQueries({ queryKey: storiesQueryKey });
      void queryClient.invalidateQueries({ queryKey: storyQueryKey(slug) });
    },
  });
}

/**
 * Responde la pregunta del nodo. Sus puntos se suman al total al momento (corte 5.1): `progress`
 * pone al día los totales y el panel y avisa la racha y los logros.
 */
export function useAnswerStoryQuestion(runId: string) {
  const queryClient = useQueryClient();
  const progressUpdate = useProgressUpdate();
  return useMutation<StoryAnswerResultDto, ApiError, string>({
    mutationFn: (optionId) => answerStoryQuestion(runId, { optionId }),
    onSuccess: (result, optionId) => {
      progressUpdate(result.progress);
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
      );
    },
  });
}

/**
 * Toma una decisión. La lectura en caché avanza al siguiente nodo (para retomarla al recargar).
 * Solo la que llega a un final puntúa (el bono de final nuevo); entonces su `progress` cambia los
 * totales, el panel, la lista y los finales de la historia, y avisa la racha y los logros. En una
 * decisión intermedia `progress` es el estado actual sin otorgar nada, así que no hace falta tocarlo.
 */
export function useDecideStory(runId: string) {
  const queryClient = useQueryClient();
  const progressUpdate = useProgressUpdate();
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
      progressUpdate(result.progress);
      void queryClient.invalidateQueries({ queryKey: storiesQueryKey });
      void queryClient.invalidateQueries({ queryKey: ['story'] });
    },
  });
}
