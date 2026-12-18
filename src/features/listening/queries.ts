import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router';
import { invalidateDashboard, useDashboard } from '@/features/dashboard/queries';
import type { ApiError } from '@/shared/api/api-error';
import { useProgressUpdate } from '@/shared/progress/use-progress-update';
import {
  answerListeningItem,
  completeListeningSession,
  fetchListeningSession,
  startListeningSession,
  type ListeningAnswerBody,
  type ListeningAnswerResponseDto,
  type ListeningCompleteResultDto,
  type ListeningSessionDto,
} from './api';

export const listeningSessionQueryKey = (id: string) => ['listening-session', id] as const;

/**
 * Sesión para retomarla al recargar. Se guarda en la caché con lo que responde el servidor y no se
 * vuelve a pedir sola, para no pisar la respuesta recién guardada.
 */
export function useListeningSession(id: string) {
  return useQuery<ListeningSessionDto, ApiError>({
    queryKey: listeningSessionQueryKey(id),
    queryFn: () => fetchListeningSession(id),
    staleTime: Infinity,
    refetchOnWindowFocus: false,
  });
}

/**
 * Sesión a medias del usuario, para "Continuar" en `/listening` (corte 5.1). Sale del panel
 * (`dashboard.listening.activeSessionId`); `null` si no hay o mientras carga.
 */
export function useActiveListeningSessionId(): string | null {
  const dashboard = useDashboard();
  return dashboard.data?.listening.activeSessionId ?? null;
}

/**
 * Crea una sesión nueva (abandona la activa, si la había) y navega a ella. El panel cambia de
 * sesión a medias.
 */
export function useStartListeningSession() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  return useMutation<ListeningSessionDto, ApiError, void>({
    mutationFn: startListeningSession,
    onSuccess: (session) => {
      queryClient.setQueryData(listeningSessionQueryKey(session.id), session);
      void invalidateDashboard(queryClient);
      void navigate(`/listening/${session.id}`);
    },
  });
}

/**
 * Responde un ítem; la corrección queda en la sesión de la caché para retomarla al recargar. Sus
 * puntos se suman al total al momento (corte 5.1): `progress` pone al día los totales y el panel y
 * avisa la racha y los logros.
 */
export function useAnswerListeningItem(sessionId: string) {
  const queryClient = useQueryClient();
  const progressUpdate = useProgressUpdate();
  return useMutation<ListeningAnswerResponseDto, ApiError, ListeningAnswerBody>({
    mutationFn: (body) => answerListeningItem(sessionId, body),
    onSuccess: ({ progress, ...answer }, body) => {
      progressUpdate(progress);
      queryClient.setQueryData<ListeningSessionDto>(
        listeningSessionQueryKey(sessionId),
        (session) =>
          session
            ? {
                ...session,
                items: session.items.map((item) =>
                  item.itemId === body.itemId ? { ...item, answer } : item,
                ),
                answeredCount: session.answeredCount + 1,
                correctCount: session.correctCount + (answer.correct ? 1 : 0),
                skippedCount: session.skippedCount + (answer.skipped ? 1 : 0),
              }
            : session,
      );
    },
  });
}

/**
 * Termina la sesión. Los puntos de los ítems ya se sumaron al responder; ahora solo se suma el bono
 * de sesión perfecta (corte 5.1). `progress` pone al día los totales y el panel y avisa los logros.
 */
export function useCompleteListeningSession(sessionId: string) {
  const queryClient = useQueryClient();
  const progressUpdate = useProgressUpdate();
  return useMutation<ListeningCompleteResultDto, ApiError, void>({
    mutationFn: () => completeListeningSession(sessionId),
    onSuccess: (result) => {
      const { summary } = result;
      queryClient.setQueryData<ListeningSessionDto>(
        listeningSessionQueryKey(sessionId),
        (session) => (session ? { ...session, status: 'completed', summary } : session),
      );
      progressUpdate(result.progress);
    },
  });
}
