import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router';
import { useAchievementsReceived } from '@/features/achievements/queries';
import { invalidateDashboard } from '@/features/dashboard/queries';
import { invalidateStats } from '@/features/gamification/queries';
import type { ApiError } from '@/shared/api/api-error';
import {
  completePronunciationSession,
  fetchPronunciationSession,
  skipPronunciationItem,
  startPronunciationSession,
  submitPronunciationAttempt,
  type CreatePronunciationAttemptDto,
  type PronunciationAttemptResultDto,
  type PronunciationCompleteResultDto,
  type PronunciationItemDto,
  type PronunciationSessionDto,
} from './api';
import { applyAttempt, applySkip } from './session-state';

export const pronunciationSessionQueryKey = (id: string) => ['pronunciation-session', id] as const;

/**
 * La sesión se guarda en la caché con lo que responde el servidor y no se vuelve a pedir sola,
 * para no pisar un intento recién enviado. Recargar la página la retoma desde el servidor.
 */
export function usePronunciationSession(id: string) {
  return useQuery<PronunciationSessionDto, ApiError>({
    queryKey: pronunciationSessionQueryKey(id),
    queryFn: () => fetchPronunciationSession(id),
    staleTime: Infinity,
    refetchOnWindowFocus: false,
  });
}

/** Crea una sesión y navega a ella. */
export function useStartPronunciationSession() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  return useMutation<PronunciationSessionDto, ApiError, void>({
    mutationFn: startPronunciationSession,
    onSuccess: (session) => {
      queryClient.setQueryData(pronunciationSessionQueryKey(session.id), session);
      void navigate(`/pronunciation/${session.id}`);
    },
  });
}

export function useSubmitPronunciationAttempt(sessionId: string) {
  const queryClient = useQueryClient();
  return useMutation<PronunciationAttemptResultDto, ApiError, CreatePronunciationAttemptDto>({
    mutationFn: (body) => submitPronunciationAttempt(sessionId, body),
    onSuccess: (result) => {
      queryClient.setQueryData<PronunciationSessionDto>(
        pronunciationSessionQueryKey(sessionId),
        (session) => (session ? applyAttempt(session, result) : session),
      );
    },
  });
}

export function useSkipPronunciationItem(sessionId: string) {
  const queryClient = useQueryClient();
  return useMutation<PronunciationItemDto, ApiError, string>({
    mutationFn: (itemId) => skipPronunciationItem(sessionId, itemId),
    onSuccess: (item) => {
      queryClient.setQueryData<PronunciationSessionDto>(
        pronunciationSessionQueryKey(sessionId),
        (session) => (session ? applySkip(session, item) : session),
      );
    },
  });
}

/**
 * Termina la sesión y devuelve el resumen (el back no lo guarda en la sesión: quien llama lo
 * conserva para mostrarlo). El back suma los puntos (con el tope diario), así que cambian los totales y
 * el panel; los logros ganados se avisan con un toast.
 */
export function useCompletePronunciationSession(sessionId: string) {
  const queryClient = useQueryClient();
  const achievementsReceived = useAchievementsReceived();
  return useMutation<PronunciationCompleteResultDto, ApiError, void>({
    mutationFn: () => completePronunciationSession(sessionId),
    onSuccess: ({ newAchievements = [] }) => {
      queryClient.setQueryData<PronunciationSessionDto>(
        pronunciationSessionQueryKey(sessionId),
        (session) => (session ? { ...session, status: 'completed' } : session),
      );
      void invalidateStats(queryClient);
      void invalidateDashboard(queryClient);
      achievementsReceived(newAchievements);
    },
  });
}
