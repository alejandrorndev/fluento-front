import type { SurvivalAbandonResultDto, SurvivalAnswerResultDto, SurvivalRunDto } from './api';

/**
 * Aplica a la partida la respuesta del servidor, sin volver a pedirla: vidas, aciertos, el siguiente
 * ejercicio y, si terminó, el motivo, los puntos y el récord.
 */
export function applySurvivalAnswer(
  run: SurvivalRunDto,
  result: SurvivalAnswerResultDto,
): SurvivalRunDto {
  return {
    ...run,
    status: result.finished ? 'finished' : 'open',
    finishedReason: result.finished ? result.finishedReason : null,
    lives: result.lives,
    score: result.score,
    bestScore: result.isNewRecord ? result.score : run.bestScore,
    exercise: result.finished ? null : result.nextExercise,
    pointsAwarded: result.pointsAwarded,
  };
}

/** La partida de la respuesta de "Terminar partida", sin los logros ni el `progress` que la acompañan. */
export function runOf(result: SurvivalAbandonResultDto): SurvivalRunDto {
  const { id, status, finishedReason, lives, maxLives, score, bestScore, exercise, pointsAwarded } =
    result;
  return { id, status, finishedReason, lives, maxLives, score, bestScore, exercise, pointsAwarded };
}

/** Superar (no empatar) el récord que había al empezar la acción que terminó la partida. */
export function isNewRecord(before: SurvivalRunDto, after: SurvivalRunDto): boolean {
  return after.score > before.bestScore;
}

/** "3 de 5 vidas", "1 de 5 vidas". */
export function livesLabel(lives: number, maxLives: number): string {
  return `${lives} de ${maxLives} ${maxLives === 1 ? 'vida' : 'vidas'}`;
}
