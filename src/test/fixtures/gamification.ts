import { HttpResponse } from 'msw';
import type { MeStatsDto } from '@/features/gamification/api';

/* Imitación de las reglas de juego del back (plan del corte 4, J1). Solo para las pruebas. */

export const levelForPoints = (points: number) => Math.floor(Math.sqrt(points / 100)) + 1;
export const pointsForLevel = (level: number) => 100 * (level - 1) ** 2;

/** Estado de juego del usuario en el "servidor". */
export type UserGameState = {
  totalPoints: number;
  currentStreak: number;
  longestStreak: number;
  studiedToday: boolean;
};

export const defaultGameState: UserGameState = {
  totalPoints: 420,
  currentStreak: 4,
  longestStreak: 9,
  studiedToday: false,
};

export function toStats(state: UserGameState): MeStatsDto {
  const gameLevel = levelForPoints(state.totalPoints);
  return {
    totalPoints: state.totalPoints,
    gameLevel,
    pointsForCurrentLevel: pointsForLevel(gameLevel),
    pointsForNextLevel: pointsForLevel(gameLevel + 1),
    currentStreak: state.currentStreak,
    longestStreak: state.longestStreak,
    studiedToday: state.studiedToday,
  };
}

/** Resolver de `GET /me/stats` con un estado fijo. */
export const statsResolver =
  (state: Partial<UserGameState> = {}) =>
  () =>
    HttpResponse.json(toStats({ ...defaultGameState, ...state }));
