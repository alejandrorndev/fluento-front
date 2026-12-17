import { HttpResponse } from 'msw';
import type {
  DashboardDailyBonusDto,
  DashboardDailyGoalsDto,
  DashboardDto,
  DashboardWeekDayDto,
  DashboardLevelProgressDto,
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

/**
 * Semana del panel por defecto: la de `FIXTURE_NOW` (jueves 10 de diciembre de 2026), con la racha
 * de 4 días (domingo a miércoles) y hoy sin estudiar.
 */
export const defaultWeek: DashboardWeekDayDto[] = (
  [
    ['2026-12-07', 'L', true],
    ['2026-12-08', 'M', true],
    ['2026-12-09', 'X', true],
    ['2026-12-10', 'J', false],
    ['2026-12-11', 'V', false],
    ['2026-12-12', 'S', false],
    ['2026-12-13', 'D', false],
  ] as const
).map(([date, weekday, studied]) => ({
  date,
  weekday,
  studied,
  isToday: date === '2026-12-10',
}));

/** Metas de hoy por defecto: ninguna cumplida, con algo de avance en la sesión. */
export const defaultDailyGoals: DashboardDailyGoalsDto = {
  items: [
    { id: 'session', done: 5, target: 20, completed: false },
    { id: 'newWords', done: 0, target: 10, completed: false },
    { id: 'dialogue', done: 0, target: 1, completed: false },
  ],
  completedCount: 0,
  total: 3,
};

export const defaultDailyBonus: DashboardDailyBonusDto = { points: 30, awarded: false };

/** Avance hacia B2 por defecto (el usuario está en B1). */
export const defaultLevelProgress: DashboardLevelProgressDto = {
  nextLevel: 'B2',
  percent: 46,
  consolidated: 120,
  required: 240,
  grammarPassed: 1,
  grammarTotal: 4,
};

export type DashboardOverrides = {
  /** Semana (Inicio H); por defecto `defaultWeek`. */
  week?: DashboardWeekDayDto[];
  dailyGoals?: DashboardDailyGoalsDto;
  dailyBonus?: Partial<DashboardDailyBonusDto>;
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
  levelProgress?: Partial<DashboardLevelProgressDto>;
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
    levelProgress: { ...defaultLevelProgress, ...overrides.levelProgress },
    week: overrides.week ?? defaultWeek,
    dailyGoals: overrides.dailyGoals ?? defaultDailyGoals,
    dailyBonus: { ...defaultDailyBonus, ...overrides.dailyBonus },
  };
  return dashboard;
}

/** Resolver de `GET /dashboard` con un estado fijo. */
export const dashboardResolver =
  (overrides: DashboardOverrides = {}) =>
  () =>
    HttpResponse.json(toDashboard(overrides));
