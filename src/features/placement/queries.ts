import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import type { MeDto } from '@/features/profile/api';
import { applyNewLevel } from '@/features/profile/queries';
import type { ApiError } from '@/shared/api/api-error';
import {
  answerPlacement,
  applyPlacement,
  fetchPlacementAttempt,
  fetchPlacementStatus,
  finishPlacement,
  startPlacement,
  type PlacementAnswerDto,
  type PlacementAnswerResultDto,
  type PlacementAttemptDto,
  type PlacementResultDto,
  type PlacementStatusDto,
  type StartPlacementDto,
} from './api';

export const placementStatusQueryKey = ['placement-status'] as const;
export const placementAttemptQueryKey = (id: string) => ['placement-attempt', id] as const;

function invalidateStatus(queryClient: QueryClient) {
  return queryClient.invalidateQueries({ queryKey: placementStatusQueryKey });
}

/** Intento abierto, último resultado y cooldown. Lo usan también el Inicio y Ajustes. */
export function usePlacementStatus() {
  return useQuery<PlacementStatusDto, ApiError>({
    queryKey: placementStatusQueryKey,
    queryFn: fetchPlacementStatus,
  });
}

/**
 * Id del examen a medias (`status.openAttemptId`), o `null` si no hay ninguno o aún no se sabe.
 * Lo usan el Inicio y Ajustes → Nivel para ofrecer "Continuar el examen".
 */
export function useOpenPlacementAttempt(): string | null {
  return usePlacementStatus().data?.openAttemptId ?? null;
}

/** Un intento para retomarlo (`GET /attempts/:id`). */
export function usePlacementAttempt(id: string) {
  return useQuery<PlacementAttemptDto, ApiError>({
    queryKey: placementAttemptQueryKey(id),
    queryFn: () => fetchPlacementAttempt(id),
    // El estado vive en el reductor de la pantalla: mientras está abierta no se vuelve a pedir por
    // sí solo (ni al volver a la pestaña). Pero cada vez que se monta sí: lo que haya en caché
    // puede ser viejo (se respondieron preguntas desde entonces) y el reductor debe nacer con lo
    // que dice el servidor, o repetiría preguntas ya respondidas.
    staleTime: Infinity,
    refetchOnMount: 'always',
    refetchOnWindowFocus: false,
  });
}

/** Empieza (o recupera) el intento y lo deja en caché para la pantalla del examen. */
export function useStartPlacement() {
  const queryClient = useQueryClient();
  return useMutation<PlacementAttemptDto, ApiError, StartPlacementDto>({
    mutationFn: startPlacement,
    onSuccess: (attempt) => {
      queryClient.setQueryData(placementAttemptQueryKey(attempt.id), attempt);
      void invalidateStatus(queryClient);
    },
    onError: () => void invalidateStatus(queryClient),
  });
}

type AnswerVariables = { attemptId: string; body: PlacementAnswerDto };

/** Guarda una respuesta; no dice si se acertó. */
export function useAnswerPlacement() {
  return useMutation<PlacementAnswerResultDto, ApiError, AnswerVariables>({
    mutationFn: ({ attemptId, body }) => answerPlacement(attemptId, body),
  });
}

/**
 * Calcula el resultado. `finish` devuelve solo el resultado: el intento en caché pasa a terminado
 * con él, para que al volver a la pantalla se muestre sin pedirlo otra vez.
 */
export function useFinishPlacement() {
  const queryClient = useQueryClient();
  return useMutation<PlacementResultDto, ApiError, string>({
    mutationFn: finishPlacement,
    onSuccess: (result, attemptId) => {
      queryClient.setQueryData<PlacementAttemptDto>(placementAttemptQueryKey(attemptId), (old) =>
        old
          ? {
              ...old,
              status: 'finished',
              stage: null,
              items: [],
              answeredItemIds: [],
              readyToFinish: false,
              finishedAt: old.finishedAt ?? new Date().toISOString(),
              result,
            }
          : old,
      );
      void invalidateStatus(queryClient);
    },
  });
}

type ApplyVariables = { attemptId: string; accept: boolean };

/**
 * Aplica o rechaza el resultado. Con la respuesta se hace lo mismo que al cambiar el nivel a mano
 * (`applyNewLevel`: sesión y panel al momento, y se vuelve a pedir todo lo que depende del nivel
 * de inglés) y además el estado del examen.
 */
export function useApplyPlacement() {
  const queryClient = useQueryClient();
  return useMutation<MeDto, ApiError, ApplyVariables>({
    mutationFn: ({ attemptId, accept }) => applyPlacement(attemptId, { accept }),
    onSuccess: (me, { attemptId, accept }) => {
      queryClient.setQueryData<PlacementAttemptDto>(placementAttemptQueryKey(attemptId), (old) =>
        old ? { ...old, applied: accept ? 'accepted' : 'declined' } : old,
      );
      applyNewLevel(queryClient, me);
      void invalidateStatus(queryClient);
    },
  });
}
