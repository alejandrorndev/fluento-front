import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAchievementsReceived } from '@/features/achievements/queries';
import { invalidateDashboard } from '@/features/dashboard/queries';
import { invalidateStats } from '@/features/gamification/queries';
import type { ApiError } from '@/shared/api/api-error';
import {
  fetchDialogue,
  fetchDialogueRun,
  fetchDialogues,
  startDialogueRun,
  submitDialogueChoice,
  type DialogueDetailDto,
  type DialogueRunDto,
  type DialogueSummaryDto,
  type DialogueTurnResultDto,
} from './api';

export const dialoguesQueryKey = ['dialogues'] as const;
export const dialogueQueryKey = (slug: string) => ['dialogue', slug] as const;
export const dialogueRunQueryKey = (id: string) => ['dialogue-run', id] as const;

/** Los diálogos con lo recomendado y las mejores estrellas. */
export function useDialogues() {
  return useQuery<DialogueSummaryDto[], ApiError>({
    queryKey: dialoguesQueryKey,
    queryFn: fetchDialogues,
  });
}

/** Resumen y objetivo de un diálogo. */
export function useDialogue(slug: string) {
  return useQuery<DialogueDetailDto, ApiError>({
    queryKey: dialogueQueryKey(slug),
    queryFn: () => fetchDialogue(slug),
  });
}

/**
 * Partida para retomarla al recargar. Se guarda en la caché con lo que responde el servidor y no se
 * vuelve a pedir sola, para no pisar el turno recién enviado.
 */
export function useDialogueRun(id: string | null) {
  return useQuery<DialogueRunDto, ApiError>({
    queryKey: dialogueRunQueryKey(id ?? ''),
    queryFn: () => fetchDialogueRun(id ?? ''),
    enabled: id !== null,
    staleTime: Infinity,
    refetchOnWindowFocus: false,
  });
}

/** Crea una partida nueva ("Empezar" o "Repetir"); abandona la abierta si la había. */
export function useStartDialogueRun(slug: string) {
  const queryClient = useQueryClient();
  return useMutation<DialogueRunDto, ApiError, void>({
    mutationFn: () => startDialogueRun(slug),
    onSuccess: (run) => queryClient.setQueryData(dialogueRunQueryKey(run.id), run),
  });
}

/**
 * Envía la opción elegida. La partida en caché avanza al siguiente nodo (para retomarla al
 * recargar). Al terminar cambian los puntos, el panel y las estrellas de la lista; los logros
 * ganados se avisan con un toast.
 */
export function useSubmitDialogueChoice(runId: string) {
  const queryClient = useQueryClient();
  const achievementsReceived = useAchievementsReceived();
  return useMutation<DialogueTurnResultDto, ApiError, string>({
    mutationFn: (choiceId) => submitDialogueChoice(runId, { choiceId }),
    onSuccess: (result) => {
      queryClient.setQueryData<DialogueRunDto>(dialogueRunQueryKey(runId), (run) =>
        run
          ? {
              ...run,
              node: result.node,
              turnCount: run.turnCount + 1,
              status: result.finished ? 'completed' : run.status,
            }
          : run,
      );
      // Los puntos se suman al total solo al terminar la partida.
      if (!result.finished) return;
      void invalidateStats(queryClient);
      void invalidateDashboard(queryClient);
      void queryClient.invalidateQueries({ queryKey: dialoguesQueryKey });
      void queryClient.invalidateQueries({ queryKey: ['dialogue'] });
      achievementsReceived(result.newAchievements);
    },
  });
}
