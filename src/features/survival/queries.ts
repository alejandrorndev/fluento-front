import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router';
import { useAchievementsReceived } from '@/features/achievements/queries';
import { invalidateDashboard } from '@/features/dashboard/queries';
import { invalidateStats } from '@/features/gamification/queries';
import type { ApiError } from '@/shared/api/api-error';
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
import { applySurvivalAnswer } from './survival-state';

export const survivalStatusQueryKey = ['survival'] as const;
export const survivalRunQueryKey = (id: string) => ['survival-run', id] as const;

function invalidateSurvivalStatus(queryClient: QueryClient): Promise<void> {
  return queryClient.invalidateQueries({ queryKey: survivalStatusQueryKey });
}

/**
 * Al terminar una partida el back suma los puntos y quizá cambia el récord:
 * cambian los totales, el panel y el estado de Supervivencia (récord y partida abierta).
 */
function invalidateAfterRun(queryClient: QueryClient) {
  void invalidateStats(queryClient);
  void invalidateDashboard(queryClient);
  void invalidateSurvivalStatus(queryClient);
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

/** La respuesta que termina la partida puede traer logros (`newAchievements`): se avisan con un toast. */
export function useSubmitSurvivalAnswer(runId: string) {
  const queryClient = useQueryClient();
  const achievementsReceived = useAchievementsReceived();
  return useMutation<SurvivalAnswerResultDto, ApiError, SurvivalAnswerBody>({
    mutationFn: (body) => submitSurvivalAnswer(runId, body),
    onSuccess: (result) => {
      queryClient.setQueryData<SurvivalRunDto>(survivalRunQueryKey(runId), (run) =>
        run ? applySurvivalAnswer(run, result) : run,
      );
      if (result.finished) invalidateAfterRun(queryClient);
      achievementsReceived(result.newAchievements ?? []);
    },
  });
}

/** Terminar la partida a mano también evalúa logros: se avisan con un toast. */
export function useAbandonSurvivalRun(runId: string) {
  const queryClient = useQueryClient();
  const achievementsReceived = useAchievementsReceived();
  return useMutation<SurvivalAbandonResultDto, ApiError, void>({
    mutationFn: () => abandonSurvivalRun(runId),
    onSuccess: ({ newAchievements = [], ...run }) => {
      queryClient.setQueryData<SurvivalRunDto>(survivalRunQueryKey(runId), run);
      invalidateAfterRun(queryClient);
      achievementsReceived(newAchievements);
    },
  });
}
