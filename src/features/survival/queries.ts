import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router';
import type { ApiError } from '@/shared/api/api-error';
import { useProgressUpdate } from '@/shared/progress/use-progress-update';
import {
  abandonSurvivalRun,
  fetchSurvivalRun,
  fetchSurvivalStatus,
  startSurvivalRun,
  submitSurvivalAnswer,
  SurvivalErrorCode,
  type SurvivalAbandonResultDto,
  type SurvivalAnswerBody,
  type SurvivalAnswerResultDto,
  type SurvivalRunDto,
  type SurvivalStatusDto,
} from './api';
import { applySurvivalAnswer, runOf } from './survival-state';

export const survivalStatusQueryKey = ['survival'] as const;
export const survivalRunQueryKey = (id: string) => ['survival-run', id] as const;

function invalidateSurvivalStatus(queryClient: QueryClient): Promise<void> {
  return queryClient.invalidateQueries({ queryKey: survivalStatusQueryKey });
}

/** Desbloqueo, récord y partida abierta. */
export function useSurvivalStatus() {
  return useQuery<SurvivalStatusDto, ApiError>({
    queryKey: survivalStatusQueryKey,
    queryFn: fetchSurvivalStatus,
  });
}

/**
 * La partida se mantiene en la caché con las respuestas del servidor, como la sesión de estudio:
 * no se vuelve a pedir sola para no pisar una respuesta recién guardada.
 */
export function useSurvivalRun(id: string) {
  return useQuery<SurvivalRunDto, ApiError>({
    queryKey: survivalRunQueryKey(id),
    queryFn: () => fetchSurvivalRun(id),
    staleTime: Infinity,
    refetchOnWindowFocus: false,
  });
}

/** Empieza (o retoma) una partida y navega a ella. */
export function useStartSurvivalRun() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  return useMutation<SurvivalRunDto, ApiError, void>({
    mutationFn: startSurvivalRun,
    onSuccess: (run) => {
      queryClient.setQueryData(survivalRunQueryKey(run.id), run);
      void invalidateSurvivalStatus(queryClient);
      void navigate(`/survival/${run.id}`);
    },
    onError: (error) => {
      // El estado creía que estaba desbloqueado: se pone al día.
      if (error.code === SurvivalErrorCode.Locked) void invalidateSurvivalStatus(queryClient);
    },
  });
}

/**
 * Cada respuesta acredita sus puntos al momento (corte 5.1): `progress` pone al día los totales y el
 * panel y avisa la racha y los logros, que pueden llegar en cualquier respuesta. Al terminar la
 * partida cambia además el estado de Supervivencia (récord y partida abierta).
 */
export function useSubmitSurvivalAnswer(runId: string) {
  const queryClient = useQueryClient();
  const progressUpdate = useProgressUpdate();
  return useMutation<SurvivalAnswerResultDto, ApiError, SurvivalAnswerBody>({
    mutationFn: (body) => submitSurvivalAnswer(runId, body),
    onSuccess: (result) => {
      queryClient.setQueryData<SurvivalRunDto>(survivalRunQueryKey(runId), (run) =>
        run ? applySurvivalAnswer(run, result) : run,
      );
      progressUpdate(result.progress);
      if (result.finished) void invalidateSurvivalStatus(queryClient);
    },
  });
}

/**
 * Terminar la partida a mano no suma puntos (ya se sumaron), pero registra el récord y evalúa
 * logros: `progress` los avisa con un toast y cambia el estado de Supervivencia.
 */
export function useAbandonSurvivalRun(runId: string) {
  const queryClient = useQueryClient();
  const progressUpdate = useProgressUpdate();
  return useMutation<SurvivalAbandonResultDto, ApiError, void>({
    mutationFn: () => abandonSurvivalRun(runId),
    onSuccess: (result) => {
      queryClient.setQueryData<SurvivalRunDto>(survivalRunQueryKey(runId), runOf(result));
      progressUpdate(result.progress);
      void invalidateSurvivalStatus(queryClient);
    },
  });
}
