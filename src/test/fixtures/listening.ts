import { http, HttpResponse } from 'msw';
import type { AchievementDto } from '@/features/achievements/api';
import type {
  ListeningAnswerBody,
  ListeningAnswerResponseDto,
  ListeningAnswerResultDto,
  ListeningCompleteResultDto,
  ListeningItemDto,
  ListeningSessionDto,
  ListeningSessionStatus,
  ListeningSummaryDto,
} from '@/features/listening/api';
import { apiUrl } from '@/test/server';
import { progressFixture } from './progress';

/* Imitación de `/listening` (diseño de la fase 4, corte 12). Solo para las pruebas. */

/** Logros nuevos del corte 12, con el formato de `newAchievements`. */
export function listeningAchievement(
  code: 'listening-first' | 'listening-perfect' | 'dictation-50',
): AchievementDto {
  const catalog = {
    'listening-first': ['Buen oído', 'Completa una sesión de Escuchar.', '👂'],
    'listening-perfect': ['Oído fino', 'Completa una sesión de Escuchar sin errores.', '🎧'],
    'dictation-50': ['Taquígrafo', 'Escribe bien 50 dictados.', '✍️'],
  } as const;
  const [name, description, icon] = catalog[code];
  return { code, name, description, icon };
}

export type ServerItem = {
  id: string;
  type: 'choose' | 'dictation';
  audioText: string;
  /** Opciones de un `choose`; la correcta es la de `answerId`. */
  options?: { id: string; text: string }[];
  answerId?: string;
  meaningEs: string;
  answer?: ListeningAnswerResultDto | null;
};

/**
 * Dos ítems: un `choose` ("apple", la correcta es la opción 3) y un `dictation` ("thank you").
 * Corto a propósito: las pruebas recorren la sesión completa.
 */
export function fixtureItems(): ServerItem[] {
  return [
    {
      id: 'item-1',
      type: 'choose',
      audioText: 'apple',
      options: [
        { id: 'opt-a', text: 'apply' },
        { id: 'opt-b', text: 'maple' },
        { id: 'opt-c', text: 'apple' },
        { id: 'opt-d', text: 'chapel' },
      ],
      answerId: 'opt-c',
      meaningEs: 'manzana',
    },
    { id: 'item-2', type: 'dictation', audioText: 'thank you', meaningEs: 'gracias' },
  ];
}

export const POINTS_CHOOSE = 5;
export const POINTS_DICTATION = 8;
export const PERFECT_BONUS = 10;

export const LISTENING_SESSION_ID = 'listening-1';

const normalize = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

function levenshtein(a: string, b: string): number {
  const row = Array.from({ length: b.length + 1 }, (_, index) => index);
  for (let i = 1; i <= a.length; i += 1) {
    let previous = row[0];
    row[0] = i;
    for (let j = 1; j <= b.length; j += 1) {
      const current = row[j];
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, previous + (a[i - 1] === b[j - 1] ? 0 : 1));
      previous = current;
    }
  }
  return row[b.length];
}

/** Corrige como el back (choose por id; dictado normalizado con Levenshtein). */
function grade(item: ServerItem, body: ListeningAnswerBody): ListeningAnswerResultDto {
  const common = {
    itemId: item.id,
    expected: item.audioText,
    term: item.audioText,
    meaningEs: item.meaningEs,
  };
  if (item.type === 'choose') {
    const correct = body.optionId === item.answerId;
    return {
      ...common,
      correct,
      almost: false,
      skipped: false,
      pointsAwarded: correct ? POINTS_CHOOSE : 0,
      correctOptionId: item.answerId ?? null,
      optionId: body.optionId ?? null,
      text: null,
    };
  }
  const skipped = (body.text ?? '').trim() === '';
  const given = normalize(body.text ?? '');
  const expected = normalize(item.audioText);
  const distance = levenshtein(given, expected);
  const exact = given === expected;
  const almost = !exact && given !== '' && distance <= Math.floor(expected.length / 6);
  const correct = exact || almost;
  return {
    ...common,
    correct,
    almost,
    skipped,
    pointsAwarded: correct ? POINTS_DICTATION : 0,
    ...(almost ? { feedbackEs: 'Casi: revisa la ortografía.' } : {}),
    correctOptionId: null,
    optionId: null,
    text: body.text ?? null,
  };
}

/** Resumen como el del back: los sin responder cuentan como incorrectos; los saltados, aparte. */
export function summarize(items: ServerItem[]): ListeningSummaryDto {
  const answers = items.map((item) => item.answer);
  const count = (type: ServerItem['type'], correctOnly: boolean) =>
    items.filter((item) => item.type === type && (!correctOnly || item.answer?.correct)).length;
  const correct = answers.filter((answer) => answer?.correct).length;
  const perfect = correct === items.length;
  const points = answers.reduce((sum, answer) => sum + (answer?.pointsAwarded ?? 0), 0);
  const perfectBonus = perfect ? PERFECT_BONUS : 0;
  return {
    correct,
    total: items.length,
    chooseCorrect: count('choose', true),
    chooseTotal: count('choose', false),
    dictationCorrect: count('dictation', true),
    dictationTotal: count('dictation', false),
    almostCount: answers.filter((answer) => answer?.almost).length,
    skipped: answers.filter((answer) => answer?.skipped).length,
    wrong: answers.filter((answer) => !answer?.correct && !answer?.skipped).length,
    points,
    perfectBonus,
    pointsAwarded: points + perfectBonus,
    perfect,
  };
}

/** Respuesta guardada de un ítem, como la devuelve `answers`. */
export function answerFor(item: ServerItem, given: { optionId?: string; text?: string }) {
  return grade(item, { itemId: item.id, ...given });
}

type ServerSession = {
  id: string;
  status: ListeningSessionStatus;
  items: ServerItem[];
  summary: ListeningSummaryDto | null;
};

type ListeningApiOptions = {
  /** Sesiones que ya existen en el servidor (para retomarlas). */
  sessions?: ServerSession[];
  /** Logros que devuelve `complete`. */
  newAchievements?: AchievementDto[];
  /** `POST /listening/sessions` responde 409 `LISTENING_NOT_ENOUGH_WORDS`. */
  notEnoughWords?: boolean;
  /** El primer envío responde 409 `LISTENING_ITEM_ALREADY_ANSWERED` (respondido en otra pestaña). */
  answeredElsewhereOnce?: boolean;
  /** Racha que avanza con la primera respuesta (corte 5.1): `progress.streakExtended` y el bono diario. */
  streakOnFirstAnswer?: { currentStreak: number; dailyBonus: number };
};

/** Sesión del servidor con los ítems de `fixtureItems`, sin responder. */
export function serverSession(overrides: Partial<ServerSession> = {}): ServerSession {
  return {
    id: LISTENING_SESSION_ID,
    status: 'active',
    items: fixtureItems(),
    summary: null,
    ...overrides,
  };
}

/** Imitación con estado: crear, retomar, responder y completar. */
export function createListeningApi({
  sessions = [],
  newAchievements = [],
  notEnoughWords = false,
  answeredElsewhereOnce = false,
  streakOnFirstAnswer,
}: ListeningApiOptions = {}) {
  const serverSessions = new Map(sessions.map((session) => [session.id, session]));
  const answersSent: ListeningAnswerBody[] = [];
  let created = 0;
  let completed = 0;
  let elsewhereOnce = answeredElsewhereOnce;
  let totalPoints = 400;

  const toDto = (session: ServerSession): ListeningSessionDto => ({
    id: session.id,
    status: session.status,
    items: session.items.map((item): ListeningItemDto => ({
      itemId: item.id,
      type: item.type,
      audioText: item.audioText,
      options: item.options ?? [],
      answer: item.answer ?? null,
    })),
    answeredCount: session.items.filter((item) => item.answer).length,
    correctCount: session.items.filter((item) => item.answer?.correct).length,
    skippedCount: session.items.filter((item) => item.answer?.skipped).length,
    total: session.items.length,
    summary: session.summary,
  });

  const error = (status: number, code: string, message: string) =>
    HttpResponse.json({ statusCode: status, code, message }, { status });

  const handlers = [
    http.post(apiUrl('/listening/sessions'), () => {
      if (notEnoughWords) {
        return error(409, 'LISTENING_NOT_ENOUGH_WORDS', 'Aún no hay palabras para escuchar.');
      }
      created += 1;
      for (const session of serverSessions.values()) {
        if (session.status === 'active') session.status = 'abandoned';
      }
      const session = serverSession({ id: `listening-new-${created}` });
      serverSessions.set(session.id, session);
      return HttpResponse.json(toDto(session), { status: 201 });
    }),
    http.get(apiUrl('/listening/sessions/:id'), ({ params }) => {
      const session = serverSessions.get(String(params.id));
      if (!session) return error(404, 'LISTENING_SESSION_NOT_FOUND', 'No existe la sesión.');
      return HttpResponse.json(toDto(session));
    }),
    http.post(apiUrl('/listening/sessions/:id/answers'), async ({ params, request }) => {
      const body = (await request.json()) as ListeningAnswerBody;
      answersSent.push(body);
      const session = serverSessions.get(String(params.id));
      if (!session) return error(404, 'LISTENING_SESSION_NOT_FOUND', 'No existe la sesión.');
      if (session.status !== 'active') {
        return error(409, 'LISTENING_SESSION_FINISHED', 'La sesión ya terminó.');
      }
      const item = session.items.find((candidate) => candidate.id === body.itemId);
      if (!item) return error(400, 'VALIDATION_ERROR', 'Ítem no válido.');
      if (elsewhereOnce && !item.answer) {
        elsewhereOnce = false;
        item.answer = grade(item, {
          itemId: item.id,
          optionId: item.answerId,
          text: item.audioText,
        });
      }
      if (item.answer) {
        return error(409, 'LISTENING_ITEM_ALREADY_ANSWERED', 'Ya respondiste este ítem.');
      }
      item.answer = grade(item, body);
      // Corte 5.1: cada respuesta acredita sus puntos al momento.
      totalPoints += item.answer.pointsAwarded;
      const streak = streakOnFirstAnswer && answersSent.length === 1 ? streakOnFirstAnswer : null;
      const progress = progressFixture({
        pointsAwarded: item.answer.pointsAwarded,
        dailyBonus: streak?.dailyBonus ?? 0,
        totalPoints,
        gameLevel: 3,
        currentStreak: streak?.currentStreak ?? 3,
        streakExtended: streak !== null,
      });
      return HttpResponse.json({ ...item.answer, progress } satisfies ListeningAnswerResponseDto);
    }),
    http.post(apiUrl('/listening/sessions/:id/complete'), ({ params }) => {
      const session = serverSessions.get(String(params.id));
      if (!session) return error(404, 'LISTENING_SESSION_NOT_FOUND', 'No existe la sesión.');
      if (session.status !== 'active') {
        return error(409, 'LISTENING_SESSION_FINISHED', 'La sesión ya terminó.');
      }
      completed += 1;
      const summary = summarize(session.items);
      // Corte 5.1: los ítems ya se acreditaron; completar solo suma el bono de sesión perfecta.
      totalPoints += summary.perfectBonus;
      session.status = 'completed';
      session.summary = summary;
      const progress = progressFixture({
        pointsAwarded: summary.perfectBonus,
        totalPoints,
        gameLevel: 3,
        newAchievements,
      });
      const result: ListeningCompleteResultDto = {
        summary,
        stats: { totalPoints, gameLevel: 3 },
        newAchievements,
        progress,
      };
      return HttpResponse.json(result);
    }),
  ];

  return {
    handlers,
    answersSent,
    /** Sesiones creadas ("Empezar" u "Otra sesión"). */
    created: () => created,
    completed: () => completed,
  };
}
