import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ApiError } from '@/shared/api/api-error';
import { useProgressUpdate } from '@/shared/progress/use-progress-update';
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

/**
 * Crea una partida nueva ("Empezar", "Empezar de nuevo" o "Repetir"); abandona la abierta si la
 * había. La lista y el detalle cambian de partida en curso (`activeRunId`, para "Continuar").
 */
export function useStartDialogueRun(slug: string) {
  const queryClient = useQueryClient();
  return useMutation<DialogueRunDto, ApiError, void>({
    mutationFn: () => startDialogueRun(slug),
    onSuccess: (run) => {
      queryClient.setQueryData(dialogueRunQueryKey(run.id), run);
      void queryClient.invalidateQueries({ queryKey: dialoguesQueryKey });
      void queryClient.invalidateQueries({ queryKey: dialogueQueryKey(slug) });
    },
  });
}

/**
 * Envía la opción elegida. La partida en caché avanza al siguiente nodo (para retomarla al
 * recargar). Cada turno acredita sus puntos al momento (corte 5.1): `progress` pone al día los
 * totales y el panel y avisa la racha y los logros. Al terminar cambian además las estrellas y la
 * partida en curso de la lista y del detalle.
 */
export function useSubmitDialogueChoice(runId: string) {
  const queryClient = useQueryClient();
  const progressUpdate = useProgressUpdate();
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
      progressUpdate(result.progress);
      if (!result.finished) return;
      void queryClient.invalidateQueries({ queryKey: dialoguesQueryKey });
      void queryClient.invalidateQueries({ queryKey: ['dialogue'] });
    },
  });
}
