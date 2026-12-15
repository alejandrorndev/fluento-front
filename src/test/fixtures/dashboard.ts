import { HttpResponse } from 'msw';
import type {
  DashboardDto,
  DashboardTodayDto,
  DashboardUserDto,
  DashboardVocabularyDto,
} from '@/features/dashboard/api';
import type { DashboardGrammarDto } from '@/features/grammar/api';
import { defaultGameState, toStats, type UserGameState } from './gamification';

export const defaultToday: DashboardTodayDto = {
  dueReviews: 12,
  newWordsAvailable: 10,
  openSessionId: null,
  nextReviewOn: null,
  unseenWords: 215,
};

export const defaultVocabulary: DashboardVocabularyDto = { total: 300, started: 85, mastered: 12 };

export const defaultUser: DashboardUserDto = {
  name: 'Estudiante',
  cefrLevel: 'B1',
  levelChosen: true,
};

/** Bloque `grammar` del panel por defecto en las pruebas. */
export const defaultDashboardGrammar: DashboardGrammarDto = {
  nextLesson: { slug: 'articles', title: 'Artículos a / an / the', cefrLevel: 'A1', order: 2 },
  passed: 1,
  total: 12,
};

export type DashboardOverrides = {
  grammar?: DashboardGrammarDto;
  user?: Partial<DashboardUserDto>;
  game?: Partial<UserGameState>;
  today?: Partial<DashboardTodayDto>;
  vocabulary?: Partial<DashboardVocabularyDto>;
};

/** Panel con los valores por defecto (plan del corte 5, P1) y los cambios dados. */
export function toDashboard(overrides: DashboardOverrides = {}): DashboardDto {
  return {
    grammar: overrides.grammar ?? defaultDashboardGrammar,
    user: { ...defaultUser, ...overrides.user },
    stats: toStats({ ...defaultGameState, ...overrides.game }),
    today: { ...defaultToday, ...overrides.today },
    vocabulary: { ...defaultVocabulary, ...overrides.vocabulary },
  };
}

/** Resolver de `GET /dashboard` con un estado fijo. */
export const dashboardResolver =
  (overrides: DashboardOverrides = {}) =>
  () =>
    HttpResponse.json(toDashboard(overrides));
