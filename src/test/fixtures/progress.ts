import type { ProgressUpdateDto } from '@/shared/progress/api-types';

/** `progress` de una respuesta puntuada: sin racha nueva ni logros, salvo que se pidan. */
export function progressFixture(overrides: Partial<ProgressUpdateDto> = {}): ProgressUpdateDto {
  return {
    pointsAwarded: 10,
    dailyBonus: 0,
    totalPoints: 250,
    gameLevel: 2,
    currentStreak: 3,
    streakExtended: false,
    newAchievements: [],
    ...overrides,
  };
}
