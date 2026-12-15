import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router';
import { useAchievementsReceived } from '@/features/achievements/queries';
import { invalidateDashboard } from '@/features/dashboard/queries';
import { invalidateStats } from '@/features/gamification/queries';
import { topicsQueryKey, wordsQueryPrefix } from '@/features/vocabulary/queries';
import type { ApiError } from '@/shared/api/api-error';
import {
  completeStudySession,
  fetchStudySession,
  startStudySession,
  StudyErrorCode,
  submitAnswer,
  type AnswerResultDto,
  type CompleteSessionDto,
  type CreateStudySessionBody,
  type StudySessionDto,
} from './api';
import { applyAnswerResult, applySummary } from './session-state';

export const studySessionQueryKey = (id: string) => ['study-session', id] as const;

/**
 * Tras responder o completar cambian los totales, el panel y el progreso de palabras y temas.
 * Solo se vuelven a pedir las consultas en pantalla; las demás quedan marcadas como viejas.
 */
function invalidateAfterStudy(queryClient: QueryClient) {
  void invalidateStats(queryClient);
  void invalidateDashboard(queryClient);
  void queryClient.invalidateQueries({ queryKey: topicsQueryKey });
  void queryClient.invalidateQueries({ queryKey: wordsQueryPrefix });
}

/**
 * La sesión se mantiene en la caché con las respuestas del servidor (respuestas y cierre),
 * así que no se vuelve a pedir sola: un refetch a destiempo podría pisar una respuesta recién guardada.
 */
export function useStudySession(id: string) {
  return useQuery<StudySessionDto, ApiError>({
    queryKey: studySessionQueryKey(id),
    queryFn: () => fetchStudySession(id),
    staleTime: Infinity,
    refetchOnWindowFocus: false,
  });
}

/** Estado de navegación hacia la sesión: se pidió un tema, pero se retomó una sesión abierta de otro. */
export type StudySessionLocationState = { resumedOtherTopic?: boolean } | null;

/** Tema de las palabras nuevas y modo (`extra` para seguir aprendiendo tras la meta del día). */
export type StartSessionVariables = CreateStudySessionBody;

/**
 * Empieza (o retoma) una sesión y navega a ella. Si había una abierta, el back la devuelve e
 * ignora el tema y el modo; en ese caso la sesión lo avisa.
 */
export function useStartSession() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  return useMutation<StudySessionDto, ApiError, StartSessionVariables>({
    mutationFn: (variables) => startStudySession(variables),
    onSuccess: (session, { topicId }) => {
      queryClient.setQueryData(studySessionQueryKey(session.id), session);
      // El panel cambió: ahora hay una sesión abierta.
      void invalidateDashboard(queryClient);
      const state: StudySessionLocationState = {
        resumedOtherTopic: topicId !== undefined && session.topicId !== topicId,
      };
      void navigate(`/study/${session.id}`, { state });
    },
    onError: (error) => {
      // El panel creía que había algo por estudiar: se pone al día.
      if (error.code === StudyErrorCode.NothingToStudy) void invalidateDashboard(queryClient);
    },
  });
}

type AnswerVariables = { exerciseId: string; answer: string };

export function useSubmitAnswer(sessionId: string) {
  const queryClient = useQueryClient();
  return useMutation<AnswerResultDto, ApiError, AnswerVariables>({
    mutationFn: ({ exerciseId, answer }) => submitAnswer(sessionId, exerciseId, answer),
    onSuccess: (result) => {
      queryClient.setQueryData<StudySessionDto>(studySessionQueryKey(sessionId), (session) =>
        session ? applyAnswerResult(session, result) : session,
      );
      invalidateAfterStudy(queryClient);
    },
  });
}

/**
 * Cierra la sesión. Los logros ganados (`newAchievements`, junto a `summary` en la respuesta) se
 * guardan en el resumen de la caché para mostrarlos en sus tarjetas, y se avisan con un toast.
 * Al recargar la sesión ya no vienen: las tarjetas se ven solo al terminarla.
 */
export function useCompleteSession(sessionId: string) {
  const queryClient = useQueryClient();
  const achievementsReceived = useAchievementsReceived();
  return useMutation<CompleteSessionDto, ApiError, void>({
    mutationFn: () => completeStudySession(sessionId),
    onSuccess: (response) => {
      const newAchievements = response.newAchievements ?? [];
      const summary = { ...response.summary, newAchievements };
      queryClient.setQueryData<StudySessionDto>(studySessionQueryKey(sessionId), (session) =>
        session ? applySummary(session, summary) : session,
      );
      invalidateAfterStudy(queryClient);
      achievementsReceived(newAchievements);
    },
  });
}
