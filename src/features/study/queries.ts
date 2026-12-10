import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router';
import { invalidateStats } from '@/features/gamification/queries';
import type { ApiError } from '@/shared/api/api-error';
import {
  completeStudySession,
  fetchStudySession,
  startStudySession,
  submitAnswer,
  type AnswerResultDto,
  type CompleteSessionDto,
  type StudySessionDto,
} from './api';
import { applyAnswerResult, applySummary } from './session-state';

export const studySessionQueryKey = (id: string) => ['study-session', id] as const;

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

/** Empieza (o retoma) una sesión y navega a ella. */
export function useStartSession() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  return useMutation<StudySessionDto, ApiError, void>({
    mutationFn: () => startStudySession(),
    onSuccess: (session) => {
      queryClient.setQueryData(studySessionQueryKey(session.id), session);
      void navigate(`/study/${session.id}`);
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
      void invalidateStats(queryClient);
    },
  });
}

export function useCompleteSession(sessionId: string) {
  const queryClient = useQueryClient();
  return useMutation<CompleteSessionDto, ApiError, void>({
    mutationFn: () => completeStudySession(sessionId),
    onSuccess: ({ summary }) => {
      queryClient.setQueryData<StudySessionDto>(studySessionQueryKey(sessionId), (session) =>
        session ? applySummary(session, summary) : session,
      );
      void invalidateStats(queryClient);
    },
  });
}
