import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router';
import { useAchievementsReceived } from '@/features/achievements/queries';
import { invalidateDashboard } from '@/features/dashboard/queries';
import { invalidateStats } from '@/features/gamification/queries';
import type { ApiError } from '@/shared/api/api-error';
import {
  answerListeningItem,
  completeListeningSession,
  fetchListeningSession,
  startListeningSession,
  type ListeningAnswerBody,
  type ListeningAnswerResultDto,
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

/** Crea una sesión nueva (abandona la activa, si la había) y navega a ella. */
export function useStartListeningSession() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  return useMutation<ListeningSessionDto, ApiError, void>({
    mutationFn: startListeningSession,
    onSuccess: (session) => {
      queryClient.setQueryData(listeningSessionQueryKey(session.id), session);
      void navigate(`/listening/${session.id}`);
    },
  });
}

/** Responde un ítem; la corrección queda en la sesión de la caché para retomarla al recargar. */
export function useAnswerListeningItem(sessionId: string) {
  const queryClient = useQueryClient();
  return useMutation<ListeningAnswerResultDto, ApiError, ListeningAnswerBody>({
    mutationFn: (body) => answerListeningItem(sessionId, body),
    onSuccess: (result, body) =>
      queryClient.setQueryData<ListeningSessionDto>(
        listeningSessionQueryKey(sessionId),
        (session) =>
          session
            ? {
                ...session,
                items: session.items.map((item) =>
                  item.itemId === body.itemId ? { ...item, answer: result } : item,
                ),
                answeredCount: session.answeredCount + 1,
                correctCount: session.correctCount + (result.correct ? 1 : 0),
              }
            : session,
      ),
  });
}

/**
 * Termina la sesión: el back suma los puntos ahora. Cambian los totales y el panel; los logros
 * ganados se avisan con un toast.
 */
export function useCompleteListeningSession(sessionId: string) {
  const queryClient = useQueryClient();
  const achievementsReceived = useAchievementsReceived();
  return useMutation<ListeningCompleteResultDto, ApiError, void>({
    mutationFn: () => completeListeningSession(sessionId),
    onSuccess: ({ summary, newAchievements }) => {
      queryClient.setQueryData<ListeningSessionDto>(
        listeningSessionQueryKey(sessionId),
        (session) => (session ? { ...session, status: 'completed', summary } : session),
      );
      void invalidateStats(queryClient);
      void invalidateDashboard(queryClient);
      achievementsReceived(newAchievements ?? []);
    },
  });
}
