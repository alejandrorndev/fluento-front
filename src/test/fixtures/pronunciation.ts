import { http, HttpResponse } from 'msw';
import type { AchievementDto } from '@/features/achievements/api';
import type {
  CreatePronunciationAttemptDto,
  PronunciationAttemptResultDto,
  PronunciationCompleteResultDto,
  PronunciationItemDto,
  PronunciationItemKind,
  PronunciationQuality,
  PronunciationSessionDto,
  PronunciationSummaryDto,
} from '@/features/pronunciation/api';
import { scorePronunciation } from '@/shared/speech/score';
import { apiUrl } from '@/test/server';
import { progressFixture } from './progress';

/* Imitación de `/pronunciation` (diseño de la fase 4, corte 13). Solo para las pruebas. */

export const PRONUNCIATION_SESSION_ID = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';
export const NEXT_PRONUNCIATION_SESSION_ID = 'ffffffff-ffff-4fff-8fff-ffffffffffff';
export const MAX_ATTEMPTS = 3;
export const DAILY_CAP = 100;
export const POINTS_BY_QUALITY: Record<PronunciationQuality, number> = {
  excellent: 5,
  good: 2,
  retry: 0,
};

export type PronunciationFixtureItem = {
  kind: PronunciationItemKind;
  textEn: string;
  textEs?: string | null;
};

/** Ítems por defecto, en orden: dos palabras y una frase (la sesión real tiene 5 y 3). */
export const pronunciationItems: PronunciationFixtureItem[] = [
  { kind: 'word', textEn: 'schedule', textEs: 'horario' },
  { kind: 'word', textEn: 'meeting', textEs: 'reunión' },
  { kind: 'phrase', textEn: 'Nice to meet you, Anna.' },
];

const rank: Record<PronunciationQuality, number> = { retry: 0, good: 1, excellent: 2 };
const better = (a: PronunciationQuality | null, b: PronunciationQuality) =>
  a === null || rank[b] > rank[a] ? b : a;

const errorBody = (statusCode: number, code: string, message: string) =>
  HttpResponse.json({ statusCode, code, message }, { status: statusCode });

type PronunciationApiOptions = {
  items?: PronunciationFixtureItem[];
  /** Ya hay una sesión (`PRONUNCIATION_SESSION_ID`) al cargar. */
  existingSession?: boolean;
  /** Puntos de pronunciación ya sumados hoy antes de esta sesión (tope: `DAILY_CAP`). */
  pointsBeforeToday?: number;
  /** Logros que desbloquea terminar la sesión. */
  newAchievements?: AchievementDto[];
  /** Racha que avanza con el primer intento (corte 5.1): `progress.streakExtended` y el bono diario. */
  streakOnFirstAttempt?: { currentStreak: number; dailyBonus: number };
};

/**
 * Imitación con estado: crea la sesión, puntúa los intentos (máximo 3 por ítem, cuenta el mejor),
 * salta ítems, termina con los puntos recortados por el tope diario y permite retomar.
 */
export function createPronunciationApi({
  items = pronunciationItems,
  existingSession = false,
  pointsBeforeToday = 0,
  newAchievements = [],
  streakOnFirstAttempt,
}: PronunciationApiOptions = {}) {
  let session: PronunciationSessionDto | null = null;
  /** Corte 5.1: puntos de pronunciación acreditados hoy (para el tope) y en la sesión. */
  let awardedToday = pointsBeforeToday;
  let awardedInSession = 0;
  let totalPoints = 420;
  const attemptBodies: CreatePronunciationAttemptDto[] = [];
  const skipped: string[] = [];
  let completions = 0;

  function newSession(id: string): PronunciationSessionDto {
    return {
      id,
      status: 'active',
      items: items.map((item, index) => ({
        itemId: `pi-${index + 1}`,
        kind: item.kind,
        textEn: item.textEn,
        textEs: item.textEs ?? null,
        attemptsLeft: MAX_ATTEMPTS,
        bestScore: null,
        bestQuality: null,
        bestWords: null,
        skipped: false,
      })),
    };
  }
  if (existingSession) session = newSession(PRONUNCIATION_SESSION_ID);

  const findItem = (itemId: string) =>
    session?.items.find((item) => item.itemId === itemId) ?? null;

  function replaceItem(updated: PronunciationItemDto) {
    session = {
      ...session!,
      items: session!.items.map((item) => (item.itemId === updated.itemId ? updated : item)),
    };
  }

  /** Intento en el "servidor" (como desde otra pestaña); también lo usan los handlers. */
  function attempt(body: CreatePronunciationAttemptDto): PronunciationAttemptResultDto | Response {
    if (!session) return errorBody(404, 'PRONUNCIATION_SESSION_NOT_FOUND', 'La sesión no existe.');
    if (session.status !== 'active') {
      return errorBody(409, 'PRONUNCIATION_SESSION_FINISHED', 'La sesión ya terminó.');
    }
    const item = findItem(body.itemId);
    if (!item) return errorBody(400, 'VALIDATION_ERROR', 'El ítem no es de la sesión.');
    if (!Array.isArray(body.alternatives) || body.alternatives.length === 0) {
      return errorBody(400, 'VALIDATION_ERROR', 'Faltan las alternativas.');
    }
    if (item.attemptsLeft === 0) {
      return errorBody(409, 'PRONUNCIATION_NO_ATTEMPTS_LEFT', 'No quedan intentos para este ítem.');
    }
    const scored = scorePronunciation(item.textEn, body.alternatives);
    const isBest = item.bestScore === null || scored.score > item.bestScore;
    const attemptsLeft = item.attemptsLeft - 1;
    const updated: PronunciationItemDto = {
      ...item,
      attemptsLeft,
      bestScore: isBest ? scored.score : item.bestScore,
      bestQuality: better(item.bestQuality, scored.quality),
      bestWords: isBest ? scored.words : item.bestWords,
    };
    replaceItem(updated);
    // Corte 5.1: el ítem acredita sus puntos la primera vez y, si mejora, solo la diferencia, con
    // el tope diario.
    const before = item.bestQuality ? POINTS_BY_QUALITY[item.bestQuality] : 0;
    const improvement = POINTS_BY_QUALITY[updated.bestQuality!] - before;
    const pointsAwarded = Math.max(0, Math.min(improvement, DAILY_CAP - awardedToday));
    awardedToday += pointsAwarded;
    awardedInSession += pointsAwarded;
    totalPoints += pointsAwarded;
    const streak = streakOnFirstAttempt && attemptBodies.length <= 1 ? streakOnFirstAttempt : null;
    return {
      itemId: item.itemId,
      ...scored,
      attemptsLeft,
      bestScore: updated.bestScore!,
      bestQuality: updated.bestQuality!,
      pointsAwarded,
      progress: progressFixture({
        pointsAwarded,
        dailyBonus: streak?.dailyBonus ?? 0,
        totalPoints,
        gameLevel: 3,
        currentStreak: streak?.currentStreak ?? 3,
        streakExtended: streak !== null,
      }),
    };
  }

  function complete(): PronunciationCompleteResultDto | Response {
    if (!session) return errorBody(404, 'PRONUNCIATION_SESSION_NOT_FOUND', 'La sesión no existe.');
    if (session.status !== 'active') {
      return errorBody(409, 'PRONUNCIATION_SESSION_FINISHED', 'La sesión ya terminó.');
    }
    const count = (quality: PronunciationQuality) =>
      session!.items.filter((item) => item.bestQuality === quality).length;
    const excellent = count('excellent');
    const good = count('good');
    const pointsEarned = excellent * POINTS_BY_QUALITY.excellent + good * POINTS_BY_QUALITY.good;
    // Corte 5.1: lo acreditado en los intentos; completar no suma nada.
    const pointsAwarded = awardedInSession;
    const summary: PronunciationSummaryDto = {
      excellent,
      good,
      retry: count('retry'),
      skipped: session.items.filter((item) => item.bestQuality === null).length,
      pointsEarned,
      pointsAwarded,
      capReached: awardedToday >= DAILY_CAP,
      dailyPointsCap: DAILY_CAP,
    };
    session = { ...session, status: 'completed' };
    completions += 1;
    const progress = progressFixture({
      pointsAwarded: 0,
      totalPoints,
      gameLevel: 3,
      newAchievements,
    });
    return {
      summary,
      stats: { totalPoints, gameLevel: 3 },
      newAchievements,
      progress,
    };
  }

  const findSession = (id: unknown) => (session && session.id === id ? session : null);
  const notFound = () =>
    errorBody(404, 'PRONUNCIATION_SESSION_NOT_FOUND', 'La sesión de pronunciación no existe.');

  const handlers = [
    http.post(apiUrl('/pronunciation/sessions'), () => {
      session = newSession(session ? NEXT_PRONUNCIATION_SESSION_ID : PRONUNCIATION_SESSION_ID);
      return HttpResponse.json(session, { status: 201 });
    }),
    http.get(apiUrl('/pronunciation/sessions/:id'), ({ params }) => {
      const found = findSession(params.id);
      return found ? HttpResponse.json(found) : notFound();
    }),
    http.post(apiUrl('/pronunciation/sessions/:id/attempts'), async ({ request, params }) => {
      if (!findSession(params.id)) return notFound();
      const body = (await request.json()) as CreatePronunciationAttemptDto;
      attemptBodies.push(body);
      const result = attempt(body);
      return result instanceof Response ? result : HttpResponse.json(result);
    }),
    http.post(apiUrl('/pronunciation/sessions/:id/items/:itemId/skip'), ({ params }) => {
      if (!findSession(params.id)) return notFound();
      const item = findItem(String(params.itemId));
      if (!item) return notFound();
      if (session!.status !== 'active') {
        return errorBody(409, 'PRONUNCIATION_SESSION_FINISHED', 'La sesión ya terminó.');
      }
      const updated = { ...item, skipped: true, attemptsLeft: 0 };
      replaceItem(updated);
      skipped.push(item.itemId);
      return HttpResponse.json(updated);
    }),
    http.post(apiUrl('/pronunciation/sessions/:id/complete'), ({ params }) => {
      if (!findSession(params.id)) return notFound();
      const result = complete();
      return result instanceof Response ? result : HttpResponse.json(result);
    }),
  ];

  return {
    handlers,
    attempt,
    complete,
    attemptBodies,
    skipped,
    get session() {
      return session;
    },
    get completions() {
      return completions;
    },
  };
}
