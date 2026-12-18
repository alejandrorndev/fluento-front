import type { DashboardTodayDto } from './api';

/** Qué toca hoy, sin la presentación (la usa `TodayActions`, el botón principal del Inicio). */
export type TodayPlan =
  | { kind: 'open'; sessionId: string }
  | { kind: 'study'; dueReviews: number; newWords: number }
  | { kind: 'upToDate'; nextReviewOn: string | null; unseenWords: number };

export type TodayState = {
  plan: TodayPlan;
  /** Sin palabras nuevas de su nivel de inglés (y sin sesión abierta): aviso con la sesión reto. */
  levelExhausted: boolean;
  pausedWords: number;
  /** Hay racha que perder hoy: lleva al menos un día y hoy aún no estudió. */
  streakAtStake: boolean;
};

/** Al día: sin sesión abierta ni nada que estudiar (repasos o palabras nuevas). */
export function isUpToDate(today: DashboardTodayDto): boolean {
  return !today.openSessionId && today.dueReviews + today.newWordsAvailable === 0;
}

export const KEEP_STREAK_LABEL = 'Mantener mi racha';

/**
 * Estado de "hoy": retomar la sesión abierta, estudiar lo pendiente (repasos y nuevas) o, al día,
 * la sesión extra o la reto. La racha está en juego si hay racha y hoy no se estudió.
 */
export function getTodayState(
  today: DashboardTodayDto,
  { studiedToday, currentStreak }: { studiedToday: boolean; currentStreak: number },
): TodayState {
  const pending = today.dueReviews + today.newWordsAvailable;
  const plan: TodayPlan = today.openSessionId
    ? { kind: 'open', sessionId: today.openSessionId }
    : pending > 0
      ? { kind: 'study', dueReviews: today.dueReviews, newWords: today.newWordsAvailable }
      : { kind: 'upToDate', nextReviewOn: today.nextReviewOn, unseenWords: today.unseenWords };
  return {
    plan,
    levelExhausted: !today.openSessionId && today.levelExhausted === true,
    pausedWords: today.pausedWords ?? 0,
    streakAtStake: currentStreak > 0 && !studiedToday,
  };
}

/**
 * Texto del botón principal: "Mantener mi racha" si hay algo que estudiar y la racha está en
 * juego; si no, el de siempre ("Continuar" o "Estudiar ahora"). Al día no hay botón principal.
 */
export function primaryLabel({ plan, streakAtStake }: TodayState): string | null {
  if (plan.kind === 'upToDate') return null;
  if (streakAtStake) return KEEP_STREAK_LABEL;
  return plan.kind === 'open' ? 'Continuar' : 'Estudiar ahora';
}

/** Minutos estimados por palabra de la sesión (repaso o nueva): unos 30 s. */
const MINUTES_PER_WORD = 0.5;

/** "12 repasos + 10 nuevas · ~11 min": el subtítulo de "Mantener mi racha". */
export function quickSummary(dueReviews: number, newWords: number): string {
  const parts: string[] = [];
  if (dueReviews > 0) parts.push(dueReviews === 1 ? '1 repaso' : `${dueReviews} repasos`);
  if (newWords > 0) parts.push(newWords === 1 ? '1 nueva' : `${newWords} nuevas`);
  const minutes = Math.max(1, Math.round((dueReviews + newWords) * MINUTES_PER_WORD));
  return `${parts.join(' + ')} · ~${minutes} min`;
}
