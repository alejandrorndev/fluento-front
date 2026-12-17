import { HttpResponse } from 'msw';
import type {
  DashboardDto,
  DashboardLevelUpDto,
  DashboardTodayDto,
  DashboardUserDto,
  DashboardVocabularyDto,
} from '@/features/dashboard/api';
import type { DashboardAchievementsDto } from '@/features/achievements/api';
import type { DashboardDialoguesDto } from '@/features/dialogues/api';
import type { DashboardGrammarDto } from '@/features/grammar/api';
import type { DashboardListeningDto } from '@/features/listening/api';
import type { DashboardPronunciationDto } from '@/features/pronunciation/api';
import type { DashboardStoriesDto } from '@/features/stories/api';
import { defaultGameState, toStats, type UserGameState } from './gamification';

export const defaultToday: DashboardTodayDto = {
  dueReviews: 12,
  newWordsAvailable: 10,
  openSessionId: null,
  nextReviewOn: null,
  unseenWords: 215,
  pausedWords: 0,
  levelExhausted: false,
};

export const defaultVocabulary: DashboardVocabularyDto = { total: 300, started: 85, mastered: 12 };

export const defaultUser: DashboardUserDto = {
  name: 'Estudiante',
  cefrLevel: 'B1',
  levelChosen: true,
  levelSource: null,
};

/** Bloque `grammar` del panel por defecto en las pruebas. */
export const defaultDashboardGrammar: DashboardGrammarDto = {
  nextLesson: { slug: 'articles', title: 'Artículos a / an / the', cefrLevel: 'A1', order: 2 },
  passed: 1,
  total: 12,
};

/** Bloque `dialogues` del panel por defecto (corte 10). */
export const defaultDashboardDialogues: DashboardDialoguesDto = {
  next: {
    slug: 'job-interview-intro',
    title: 'Entrevista: preséntate',
    cefrLevel: 'B1',
    isChallenge: false,
  },
  completed: 2,
  total: 12,
};

/**
 * Bloque `stories` del panel por defecto (corte 11), el de `createStoriesApi`: 1 de 18 finales y la
 * primera recomendada sin finales.
 */
export const defaultDashboardStories: DashboardStoriesDto = {
  endingsFound: 1,
  endingsTotal: 18,
  next: { slug: 'the-mountain-trip', title: 'La excursión a la montaña', isChallenge: false },
};

/** Bloque `achievements` del panel por defecto (el de `fixtureAchievements`: 7 de 20). */
export const defaultDashboardAchievements: DashboardAchievementsDto = { unlocked: 7, total: 20 };

/** Bloque `pronunciation` del panel por defecto (corte 13). */
export const defaultDashboardPronunciation: DashboardPronunciationDto = {
  sessionsCompleted: 3,
  excellentTotal: 14,
  activeSessionId: null,
};

/** Bloque `listening` del panel por defecto (corte 12). */
export const defaultDashboardListening: DashboardListeningDto = {
  sessionsCompleted: 4,
  bestScore: 8,
  activeSessionId: null,
};

export type DashboardOverrides = {
  achievements?: DashboardAchievementsDto;
  grammar?: DashboardGrammarDto;
  dialogues?: DashboardDialoguesDto;
  stories?: DashboardStoriesDto;
  /** `null`: un back anterior al corte 13, sin el bloque. */
  pronunciation?: DashboardPronunciationDto;
  /** `null`: un back anterior al corte 12, sin el bloque. */
  listening?: DashboardListeningDto;
  user?: Partial<DashboardUserDto>;
  game?: Partial<UserGameState>;
  today?: Partial<DashboardTodayDto>;
  vocabulary?: Partial<DashboardVocabularyDto>;
  /** Propuesta de subir de nivel de inglés (fase 7); por defecto `null`. */
  levelUp?: DashboardLevelUpDto | null;
};

/** Panel con los valores por defecto (plan del corte 5, P1) y los cambios dados. */
export function toDashboard(overrides: DashboardOverrides = {}): DashboardDto {
  const dashboard: DashboardDto = {
    stories: overrides.stories ?? defaultDashboardStories,
    dialogues: overrides.dialogues ?? defaultDashboardDialogues,
    achievements: overrides.achievements ?? defaultDashboardAchievements,
    grammar: overrides.grammar ?? defaultDashboardGrammar,
    user: { ...defaultUser, ...overrides.user },
    stats: toStats({ ...defaultGameState, ...overrides.game }),
    today: { ...defaultToday, ...overrides.today },
    vocabulary: { ...defaultVocabulary, ...overrides.vocabulary },
    pronunciation: overrides.pronunciation ?? defaultDashboardPronunciation,
    listening: overrides.listening ?? defaultDashboardListening,
    levelUp: overrides.levelUp ?? null,
  };
  return dashboard;
}

/** Resolver de `GET /dashboard` con un estado fijo. */
export const dashboardResolver =
  (overrides: DashboardOverrides = {}) =>
  () =>
    HttpResponse.json(toDashboard(overrides));
