import type { MeStatsDto } from './api';

export type LevelProgressStats = Pick<
  MeStatsDto,
  'gameLevel' | 'totalPoints' | 'pointsForCurrentLevel' | 'pointsForNextLevel'
>;

/**
 * Avance del nivel de juego: de `pointsForCurrentLevel` a `pointsForNextLevel`. `current` queda
 * dentro de ese tramo (para `aria-valuenow`) y `missing` son los puntos que faltan.
 */
export function levelProgress(stats: LevelProgressStats) {
  const { gameLevel, totalPoints, pointsForCurrentLevel, pointsForNextLevel } = stats;
  const span = pointsForNextLevel - pointsForCurrentLevel;
  const current = Math.min(Math.max(totalPoints, pointsForCurrentLevel), pointsForNextLevel);
  return {
    nextLevel: gameLevel + 1,
    current,
    percent: span > 0 ? Math.round(((current - pointsForCurrentLevel) / span) * 100) : 100,
    missing: Math.max(pointsForNextLevel - totalPoints, 0),
  };
}
