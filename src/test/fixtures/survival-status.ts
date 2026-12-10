import { HttpResponse } from 'msw';
import type { SurvivalStatusDto } from '@/features/survival/api';

/* Estado de Supervivencia por defecto (sin dependencias de `server.ts`, que lo usa). */

export const defaultSurvivalStatus: SurvivalStatusDto = {
  unlocked: true,
  startedWords: 85,
  requiredWords: 20,
  bestScore: 7,
  openRunId: null,
};

/** Resolver de `GET /survival` con un estado fijo. */
export const survivalStatusResolver =
  (overrides: Partial<SurvivalStatusDto> = {}) =>
  () =>
    HttpResponse.json({ ...defaultSurvivalStatus, ...overrides });
