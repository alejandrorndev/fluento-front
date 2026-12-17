import { formatCalendarDate, todayCalendarDate } from '@/shared/lib/dates';
import type {
  PlacementAnswerResultDto,
  PlacementApplied,
  PlacementAttemptDto,
  PlacementItemDto,
  PlacementLevel,
  PlacementResultDto,
  PlacementStage,
} from './api';

/** Ruta de un intento del examen (en curso o terminado). */
export function placementAttemptPath(attemptId: string): string {
  return `/placement/${attemptId}`;
}

/** Etapas del examen (enrutamiento y precisión). */
export const STAGE_COUNT = 2;

/** Veces que se puede escuchar el audio de un ítem de `listening`. */
export const MAX_PLAYS = 2;

export const PLACEMENT_LEVELS: readonly PlacementLevel[] = ['A1', 'A2', 'B1', 'B2'];

/**
 * - `question`: respondiendo la etapa en curso;
 * - `transition`: acaba de terminar la etapa 1 y ya llegaron los ítems de la 2;
 * - `finishing`: todo respondido, falta pedir el resultado;
 * - `result`: resultado calculado.
 */
export type PlacementPhase = 'question' | 'transition' | 'finishing' | 'result';

export type PlacementState = {
  attemptId: string;
  stage: PlacementStage;
  items: PlacementItemDto[];
  /** Ítems de la etapa en curso ya respondidos. */
  answered: string[];
  /** Ítem en pantalla. */
  index: number;
  phase: PlacementPhase;
  result: PlacementResultDto | null;
  /** Qué se decidió ya con el resultado (al retomar un intento terminado). */
  applied: PlacementApplied | null;
};

export type PlacementAction =
  | { type: 'loaded'; attempt: PlacementAttemptDto }
  | { type: 'answered'; itemId: string; response: PlacementAnswerResultDto }
  | { type: 'continued' }
  | { type: 'finished'; result: PlacementResultDto };

/** Primer ítem sin responder; si están todos, -1. */
export function firstUnanswered(items: PlacementItemDto[], answered: readonly string[]): number {
  return items.findIndex((item) => !answered.includes(item.id));
}

/** Estado inicial a partir del intento (nuevo o para retomar). */
export function stateFromAttempt(attempt: PlacementAttemptDto): PlacementState {
  const answered = attempt.answeredItemIds.filter((id) =>
    attempt.items.some((item) => item.id === id),
  );
  const base = {
    attemptId: attempt.id,
    // Un intento que ya no está abierto trae `stage: null`.
    stage: attempt.stage ?? STAGE_COUNT,
    items: attempt.items,
    answered,
    result: attempt.result,
    applied: attempt.applied,
  };
  if (attempt.result) return { ...base, index: 0, phase: 'result' };
  const index = firstUnanswered(attempt.items, answered);
  if (attempt.readyToFinish || index === -1) {
    return { ...base, index: Math.max(0, attempt.items.length - 1), phase: 'finishing' };
  }
  return { ...base, index, phase: 'question' };
}

export function placementReducer(state: PlacementState, action: PlacementAction): PlacementState {
  switch (action.type) {
    case 'loaded':
      return stateFromAttempt(action.attempt);
    case 'answered': {
      if (state.phase !== 'question' || state.answered.includes(action.itemId)) return state;
      const { response } = action;
      if (response?.items && response.stage !== state.stage) {
        return {
          ...state,
          stage: response.stage,
          items: response.items,
          answered: [],
          index: 0,
          phase: 'transition',
        };
      }
      const answered = [...state.answered, action.itemId];
      const index = firstUnanswered(state.items, answered);
      return index === -1
        ? { ...state, answered, phase: 'finishing' }
        : { ...state, answered, index };
    }
    case 'continued':
      return state.phase === 'transition' ? { ...state, phase: 'question' } : state;
    case 'finished':
      return { ...state, phase: 'result', result: action.result };
  }
}

export type PlacementProgress = {
  number: number;
  total: number;
  stage: PlacementStage;
  /** "Pregunta 5 de 12 · Etapa 1 de 2". */
  label: string;
  /** Porcentaje de la etapa ya respondido. */
  percent: number;
};

export function progressOf(state: PlacementState): PlacementProgress {
  const total = state.items.length;
  const number = Math.min(state.index + 1, total);
  return {
    number,
    total,
    stage: state.stage,
    label: `Pregunta ${number} de ${total} · Etapa ${state.stage} de ${STAGE_COUNT}`,
    percent: total > 0 ? Math.round((state.answered.length / total) * 100) : 0,
  };
}

export function currentItem(state: PlacementState): PlacementItemDto | undefined {
  return state.items[state.index];
}

/** Porcentaje entero de aciertos (0 si no se preguntó nada). */
export function percentOf(correct: number, asked: number): number {
  return asked > 0 ? Math.round((correct / asked) * 100) : 0;
}

/**
 * ¿Se puede repetir ya? `canStartAt` null o pasado. Devuelve la fecha si todavía hay que esperar.
 */
export function cooldownDate(canStartAt: string | null, now: Date = new Date()): Date | null {
  if (!canStartAt) return null;
  const date = new Date(canStartAt);
  return Number.isNaN(date.getTime()) || date <= now ? null : date;
}

/** "miércoles 23 de diciembre" (con el año si no es el actual). */
export function formatRetryDate(date: Date, now: Date = new Date()): string {
  return formatCalendarDate(todayCalendarDate(date), now);
}
