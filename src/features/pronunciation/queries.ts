import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router';
import { invalidateDashboard, useDashboard } from '@/features/dashboard/queries';
import type { ApiError } from '@/shared/api/api-error';
import { useProgressUpdate } from '@/shared/progress/use-progress-update';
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

/**
 * Sesión a medias del usuario, para "Continuar" en `/pronunciation` (corte 5.1). Sale del panel
 * (`dashboard.pronunciation.activeSessionId`); `null` si no hay o mientras carga.
 */
export function useActivePronunciationSessionId(): string | null {
  const dashboard = useDashboard();
  return dashboard.data?.pronunciation.activeSessionId ?? null;
}

/** Crea una sesión (la activa anterior queda abandonada) y navega a ella. El panel cambia de sesión a medias. */
export function useStartPronunciationSession() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  return useMutation<PronunciationSessionDto, ApiError, void>({
    mutationFn: startPronunciationSession,
    onSuccess: (session) => {
      queryClient.setQueryData(pronunciationSessionQueryKey(session.id), session);
      void invalidateDashboard(queryClient);
      void navigate(`/pronunciation/${session.id}`);
    },
  });
}

/**
 * Envía un intento. Sus puntos (los del ítem la primera vez o lo que mejoró) se suman al total al
 * momento (corte 5.1): `progress` pone al día los totales y el panel y avisa la racha y los logros.
 */
export function useSubmitPronunciationAttempt(sessionId: string) {
  const queryClient = useQueryClient();
  const progressUpdate = useProgressUpdate();
  return useMutation<PronunciationAttemptResultDto, ApiError, CreatePronunciationAttemptDto>({
    mutationFn: (body) => submitPronunciationAttempt(sessionId, body),
    onSuccess: (result) => {
      queryClient.setQueryData<PronunciationSessionDto>(
        pronunciationSessionQueryKey(sessionId),
        (session) => (session ? applyAttempt(session, result) : session),
      );
      progressUpdate(result.progress);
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
 * conserva para mostrarlo). Los puntos ya se sumaron en cada intento y Pronunciar no tiene bono
 * (corte 5.1); `progress` pone al día los totales y el panel y avisa los logros.
 */
export function useCompletePronunciationSession(sessionId: string) {
  const queryClient = useQueryClient();
  const progressUpdate = useProgressUpdate();
  return useMutation<PronunciationCompleteResultDto, ApiError, void>({
    mutationFn: () => completePronunciationSession(sessionId),
    onSuccess: (result) => {
      queryClient.setQueryData<PronunciationSessionDto>(
        pronunciationSessionQueryKey(sessionId),
        (session) => (session ? { ...session, status: 'completed' } : session),
      );
      progressUpdate(result.progress);
    },
  });
}
