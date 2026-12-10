import type {
  AnswerResultDto,
  ExerciseDto,
  ExerciseResultDto,
  SessionSummaryDto,
  StudySessionDto,
} from './api';

/** Primer ejercicio sin responder, en el orden del servidor (los reintentos van al final). */
export function nextExercise(session: StudySessionDto): ExerciseDto | undefined {
  return session.exercises.find((exercise) => !exercise.answered);
}

/**
 * Aplica a la sesión la respuesta del servidor, sin volver a pedirla:
 * marca el ejercicio como respondido con su resultado, agrega el reintento al final
 * (si lo hay y no estaba ya) y actualiza el progreso.
 */
export function applyAnswerResult(
  session: StudySessionDto,
  answer: AnswerResultDto,
): StudySessionDto {
  const { retryExercise, sessionProgress, ...result } = answer;
  const exerciseResult: ExerciseResultDto = result;
  const exercises = session.exercises.map((exercise): ExerciseDto =>
    exercise.exerciseId === answer.exerciseId
      ? { ...exercise, answered: true, result: exerciseResult }
      : exercise,
  );
  if (retryExercise && !exercises.some((e) => e.exerciseId === retryExercise.exerciseId)) {
    exercises.push(retryExercise);
  }
  return { ...session, exercises, progress: sessionProgress };
}

/** Marca la sesión como completada con el resumen que devolvió `complete`. */
export function applySummary(
  session: StudySessionDto,
  summary: SessionSummaryDto,
): StudySessionDto {
  return { ...session, status: 'completed', summary };
}
