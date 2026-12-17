import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router';
import { invalidateDashboard } from '@/features/dashboard/queries';
import { topicsQueryKey, wordsQueryPrefix } from '@/features/vocabulary/queries';
import type { ApiError } from '@/shared/api/api-error';
import { useProgressUpdate } from '@/shared/progress/use-progress-update';
import { useSound } from '@/shared/sound';
import {
  completeStudySession,
  fetchStudySession,
  startStudySession,
  StudyErrorCode,
  submitAnswer,
  type AnswerResultDto,
  type CompleteSessionDto,
  type StartStudySessionBody,
  type StudySessionDto,
} from './api';
import { applyAnswerResult, applySummary } from './session-state';

export const studySessionQueryKey = (id: string) => ['study-session', id] as const;

/**
 * Tras responder o completar cambia el progreso de palabras y temas (los totales y el panel los
 * invalida `useProgressUpdate`). Solo se vuelven a pedir las consultas en pantalla.
 */
function invalidateWords(queryClient: QueryClient) {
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

/**
 * Tema de las palabras nuevas y modo (`extra` para seguir aprendiendo tras la meta del día,
 * `challenge` para la sesión reto del nivel siguiente).
 */
export type StartSessionVariables = StartStudySessionBody;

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

/**
 * Responde un ejercicio. Desde el corte 5.1 cada respuesta acredita sus puntos y, si es la primera
 * del día, la racha y el bono diario: `progress` lo avisa (toast de racha y de logros).
 *
 * Suena al guardar la respuesta, que es cuando aparece su corrección: `correct` con el combo de la
 * sesión (`sessionProgress.consecutiveCorrect`, que lleva el servidor) o `incorrect`.
 */
export function useSubmitAnswer(sessionId: string) {
  const queryClient = useQueryClient();
  const progressUpdate = useProgressUpdate();
  const play = useSound();
  return useMutation<AnswerResultDto, ApiError, AnswerVariables>({
    mutationFn: ({ exerciseId, answer }) => submitAnswer(sessionId, exerciseId, answer),
    onSuccess: (result) => {
      queryClient.setQueryData<StudySessionDto>(studySessionQueryKey(sessionId), (session) =>
        session ? applyAnswerResult(session, result) : session,
      );
      invalidateWords(queryClient);
      if (result.isCorrect) play('correct', { combo: result.sessionProgress.consecutiveCorrect });
      else play('incorrect');
      progressUpdate(result.progress);
    },
  });
}

/**
 * Cierra la sesión. Los logros ganados (`newAchievements`, junto a `summary` en la respuesta) se
 * guardan en el resumen de la caché para mostrarlos en sus tarjetas, y se avisan con un toast.
 * Al recargar la sesión ya no vienen: las tarjetas se ven solo al terminarla.
 * El aviso lo da `useProgressUpdate` con `progress` (corte 5.1).
 *
 * Al cerrar aparece el resumen: suena `perfect` si la sesión no tuvo fallos, si no `complete`.
 */
export function useCompleteSession(sessionId: string) {
  const queryClient = useQueryClient();
  const progressUpdate = useProgressUpdate();
  const play = useSound();
  return useMutation<CompleteSessionDto, ApiError, void>({
    mutationFn: () => completeStudySession(sessionId),
    onSuccess: (response) => {
      const newAchievements = response.newAchievements ?? [];
      const summary = { ...response.summary, newAchievements };
      queryClient.setQueryData<StudySessionDto>(studySessionQueryKey(sessionId), (session) =>
        session ? applySummary(session, summary) : session,
      );
      invalidateWords(queryClient);
      play(response.summary.wrongCount === 0 ? 'perfect' : 'complete');
      // `progress.newAchievements` es el mismo `newAchievements`: se avisa una sola vez.
      progressUpdate(response.progress);
    },
  });
}
