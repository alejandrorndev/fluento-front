import { http, HttpResponse } from 'msw';
import type { AchievementDto } from '@/features/achievements/api';
import type {
  AnswerResultDto,
  ExerciseDto,
  NothingToStudyReason,
  SessionSummaryDto,
  StartStudySessionBody,
  StudySessionDto,
} from '@/features/study/api';
import type { ProgressUpdateDto } from '@/shared/progress/api-types';
import { apiUrl } from '@/test/server';
import { defaultDailyGoals, defaultWeek, toDashboard } from './dashboard';
import { defaultGameState, levelForPoints, toStats, type UserGameState } from './gamification';

export const SESSION_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
/** Id de la sesión extra (`mode: 'extra'`) que se crea tras completar la del día. */
export const EXTRA_SESSION_ID = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
/** Id de la sesión reto (`mode: 'challenge'`, fase 7). */
export const CHALLENGE_SESSION_ID = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';

/** Datos que solo conoce el "servidor": la palabra completa de cada ejercicio. */
type HiddenWord = {
  id: string;
  term: string;
  meaningEs: string;
  exampleEn: string;
  exampleEs: string;
};

const postpone: HiddenWord = {
  id: 'w-postpone',
  term: 'postpone',
  meaningEs: 'posponer',
  exampleEn: 'We had to postpone the meeting.',
  exampleEs: 'Tuvimos que posponer la reunión.',
};
const agenda: HiddenWord = {
  id: 'w-agenda',
  term: 'agenda',
  meaningEs: 'orden del día',
  exampleEn: "Let's look at the agenda for today.",
  exampleEs: 'Veamos el orden del día de hoy.',
};
const deadline: HiddenWord = {
  id: 'w-deadline',
  term: 'deadline',
  meaningEs: 'fecha límite',
  exampleEn: 'The deadline is on Friday.',
  exampleEs: 'La fecha límite es el viernes.',
};

const option = (id: string, text: string) => ({ id, text });

function choiceExercise(
  exerciseId: string,
  word: HiddenWord,
  options: { id: string; text: string }[],
  isNew: boolean,
): ExerciseDto {
  return {
    exerciseId,
    type: 'choice',
    isNew,
    isRetry: false,
    answered: false,
    word: { id: word.id, term: word.term, partOfSpeech: 'verb', cefrLevel: 'B1' },
    prompt: { exampleEn: word.exampleEn },
    options,
    presentation: isNew
      ? { meaningEs: word.meaningEs, exampleEn: word.exampleEn, exampleEs: word.exampleEs }
      : null,
    result: null,
    needsHint: false,
    // Como el back: dos opciones incorrectas, nunca la correcta.
    hint: {
      eliminatedOptionIds: options
        .filter((item) => item.id !== correctOptionIds[exerciseId])
        .slice(-2)
        .map((item) => item.id),
    },
  };
}

/** `withoutExample`: palabra propia sin ejemplo, con consigna en lugar de frase (corte 7). */
function writeExercise(
  exerciseId: string,
  word: HiddenWord,
  isRetry: boolean,
  withoutExample = false,
): ExerciseDto {
  return {
    exerciseId,
    type: 'write',
    isNew: false,
    isRetry,
    answered: false,
    word: { id: word.id, partOfSpeech: 'noun', cefrLevel: 'B1' },
    prompt: withoutExample
      ? {
          exampleEnWithBlank: null,
          meaningEs: word.meaningEs,
          instruction: `Escribe en inglés: ${word.meaningEs}`,
        }
      : {
          exampleEnWithBlank: word.exampleEn.replace(word.term, '____'),
          meaningEs: word.meaningEs,
          instruction: null,
        },
    options: null,
    presentation: null,
    result: null,
    needsHint: false,
    hint: {
      ...writeHintOf(word.term),
      exampleEs: withoutExample ? null : word.exampleEs,
    },
  };
}

/**
 * Sesión pequeña: una palabra nueva `choice`, una `choice` de repaso y una `write`.
 * Las opciones correctas son "posponer" (tecla 1 en la primera) y "orden del día" (tecla 2 en la segunda).
 */
function initialExercises(writeWithoutExample: boolean): ExerciseDto[] {
  return [
    choiceExercise(
      'ex-1',
      postpone,
      [
        option('opt-1a', 'posponer'),
        option('opt-1b', 'reunión'),
        option('opt-1c', 'puntual'),
        option('opt-1d', 'equipaje'),
      ],
      true,
    ),
    choiceExercise(
      'ex-2',
      agenda,
      [
        option('opt-2a', 'equipaje'),
        option('opt-2b', 'orden del día'),
        option('opt-2c', 'despertarse'),
        option('opt-2d', 'brevemente'),
      ],
      false,
    ),
    writeExercise('ex-3', deadline, false, writeWithoutExample),
  ];
}

const words: Record<string, HiddenWord> = { 'ex-1': postpone, 'ex-2': agenda, 'ex-3': deadline };
/** Id opaco de la opción correcta de cada `choice` (como en el back, no es el id de la palabra). */
const correctOptionIds: Record<string, string> = { 'ex-1': 'opt-1a', 'ex-2': 'opt-2b' };
/** Un reintento (`ex-N-retry`) es de la misma palabra que su ejercicio original. */
const wordOf = (exerciseId: string) => words[exerciseId.replace(/-retry$/, '')];

/** `NOTHING_TO_STUDY` con su motivo (`details.reason`, fase 7). */
const nothingToStudy = (reason: NothingToStudyReason) =>
  HttpResponse.json(
    {
      statusCode: 409,
      code: 'NOTHING_TO_STUDY',
      message: 'No hay nada que estudiar por ahora.',
      details: { reason },
    },
    { status: 409 },
  );

const errorBody = (statusCode: number, code: string, message: string) =>
  HttpResponse.json({ statusCode, code, message }, { status: statusCode });

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const normalize = (text: string) => text.trim().replace(/\s+/g, ' ').toLowerCase();

/** Bono diario: desde el corte 5.1 lo da la primera respuesta del día, no el cierre. */
export const DAILY_BONUS = 30;

/** Fecha del primer repaso de las palabras de la sesión (la de `review.nextReviewOn`). */
export const NEXT_REVIEW_ON = '2026-12-14';

type StudyApiOptions = {
  /** Si se da, ya hay una sesión abierta creada con ese tema (`null` = sin tema). */
  openSessionTopicId?: string | null;
  /** Palabras nunca vistas (`dashboard.today.unseenWords`); con 0, la sesión extra no tiene qué traer. */
  unseenWords?: number;
  /** Temas sin palabras nunca vistas: la sesión extra con ese tema responde `NOTHING_TO_STUDY`. */
  exhaustedTopicIds?: string[];
  /** El ejercicio `write` es de una palabra propia sin ejemplo (corte 7). */
  writeWithoutExample?: boolean;
  /** Logros que desbloquea completar la sesión (`newAchievements`, corte 9). */
  newAchievements?: AchievementDto[];
  /** Ejercicios cuya palabra acumula fallos: vienen con `needsHint: true`. */
  needsHintExerciseIds?: string[];
  /** Ya vio todas las palabras de su nivel de inglés: la sesión extra responde `level-exhausted`. */
  levelExhausted?: boolean;
  /** Ya hizo la sesión extra de hoy: otra responde `extra-limit`. */
  extraDone?: boolean;
  /** Quedan palabras de reto (por defecto); si no, el reto responde `no-challenge`. */
  challengeWords?: boolean;
  /** Ya practicó hoy las 5 palabras reto: el reto responde `challenge-limit`. */
  challengeDone?: boolean;
};

const newSession = (
  id: string,
  topicId: string | null,
  writeWithoutExample = false,
  needsHintExerciseIds: string[] = [],
): StudySessionDto => ({
  id,
  status: 'open',
  topicId,
  startedAt: '2026-12-10T15:00:00.000Z',
  completedAt: null,
  progress: { answered: 0, total: 3, consecutiveCorrect: 0, pointsEarned: 0 },
  exercises: initialExercises(writeWithoutExample).map((exercise) => ({
    ...exercise,
    needsHint: needsHintExerciseIds.includes(exercise.exerciseId),
  })),
  summary: null,
});

/**
 * Imitación con estado de `/study-sessions`, `/me/stats` y `/dashboard`: arma, califica, agrega
 * reintentos, suma puntos y cierra como lo describen los planes de los cortes 3, 4 y 5. Cada prueba
 * crea la suya; `game` es el estado de juego del usuario antes de la sesión.
 */
export function createStudyApi(
  game: Partial<UserGameState> = {},
  {
    openSessionTopicId,
    unseenWords = 215,
    exhaustedTopicIds = [],
    writeWithoutExample = false,
    newAchievements = [],
    needsHintExerciseIds = [],
    levelExhausted = false,
    extraDone = false,
    challengeWords = true,
    challengeDone = false,
  }: StudyApiOptions = {},
) {
  const user: UserGameState = { ...defaultGameState, ...game };
  /** Cuerpos recibidos en `POST /study-sessions`. */
  const startRequests: StartStudySessionBody[] = [];
  let session: StudySessionDto = newSession(
    SESSION_ID,
    openSessionTopicId ?? null,
    writeWithoutExample,
    needsHintExerciseIds,
  );
  let firstTryWrong: HiddenWord[] = [];
  let correctCount = 0;
  let created = openSessionTopicId !== undefined;

  /** Responde un ejercicio como lo haría el back; devuelve el resultado o un error. */
  function answer(exerciseId: string, given: string): AnswerResultDto | Response {
    if (session.status === 'completed') {
      return errorBody(409, 'SESSION_ALREADY_COMPLETED', 'La sesión ya terminó.');
    }
    const index = session.exercises.findIndex((e) => e.exerciseId === exerciseId);
    const exercise = session.exercises[index];
    if (!exercise) return errorBody(404, 'EXERCISE_NOT_FOUND', 'El ejercicio no existe.');
    if (exercise.answered) {
      return errorBody(409, 'EXERCISE_ALREADY_ANSWERED', 'Este ejercicio ya fue respondido.');
    }
    const word = wordOf(exerciseId);
    const isCorrect =
      exercise.type === 'choice'
        ? given === correctOptionIds[exerciseId]
        : normalize(given) === word.term;
    const { progress } = session;

    const consecutiveCorrect = exercise.isRetry
      ? progress.consecutiveCorrect
      : isCorrect
        ? progress.consecutiveCorrect + 1
        : 0;
    const base = isCorrect && !exercise.isRetry ? (exercise.type === 'choice' ? 10 : 15) : 0;
    const streakBonus = base > 0 && consecutiveCorrect % 5 === 0 ? 20 : 0;

    let retryExercise: ExerciseDto | null = null;
    if (!isCorrect && !exercise.isRetry) {
      firstTryWrong.push(word);
      retryExercise = writeExercise(`${exerciseId}-retry`, word, true, writeWithoutExample);
    }
    if (isCorrect && !exercise.isRetry) correctCount += 1;

    const result = {
      exerciseId,
      isCorrect,
      answerGiven: given,
      correctAnswer: exercise.type === 'choice' ? word.meaningEs : word.term,
      word,
      points: { base, streakBonus, total: base + streakBonus },
      review: exercise.isRetry
        ? null
        : {
            previousBox: exercise.isNew ? null : 2,
            newBox: isCorrect ? 3 : 1,
            nextReviewOn: NEXT_REVIEW_ON,
          },
    };
    const exercises = [...session.exercises];
    exercises[index] = { ...exercise, answered: true, result };
    if (retryExercise) exercises.push(retryExercise);
    const sessionProgress = {
      answered: progress.answered + 1,
      total: exercises.length,
      consecutiveCorrect,
      pointsEarned: progress.pointsEarned + base + streakBonus,
    };
    session = { ...session, exercises, progress: sessionProgress };
    const progressUpdate = award(base + streakBonus);
    const stats = { totalPoints: user.totalPoints, gameLevel: levelForPoints(user.totalPoints) };
    return { ...result, retryExercise, sessionProgress, stats, progress: progressUpdate };
  }

  /**
   * Como `ProgressAwardService.award` (corte 5.1): la primera actividad del día mueve la racha y
   * da el bono diario; luego suma los puntos.
   */
  function award(points: number, achievements: AchievementDto[] = []): ProgressUpdateDto {
    const firstToday = !user.studiedToday;
    const dailyBonus = firstToday ? DAILY_BONUS : 0;
    if (firstToday) {
      user.currentStreak += 1;
      user.longestStreak = Math.max(user.longestStreak, user.currentStreak);
      user.studiedToday = true;
    }
    user.totalPoints += points + dailyBonus;
    return {
      pointsAwarded: points,
      dailyBonus,
      totalPoints: user.totalPoints,
      gameLevel: levelForPoints(user.totalPoints),
      currentStreak: user.currentStreak,
      streakExtended: firstToday,
      newAchievements: achievements,
    };
  }

  /**
   * Cierra la sesión (corte 5.1): los puntos, la racha y el bono ya se dieron al responder, así que
   * el resumen informa los valores actuales, con bono 0 y la racha sin cambios.
   */
  function summary(): SessionSummaryDto {
    const pointsEarned = session.progress.pointsEarned;
    return {
      pointsEarned,
      dailyBonus: 0,
      levelBefore: levelForPoints(user.totalPoints - pointsEarned),
      levelAfter: levelForPoints(user.totalPoints),
      streakBefore: user.currentStreak,
      streakAfter: user.currentStreak,
      totalPoints: user.totalPoints,
      correctCount,
      wrongCount: firstTryWrong.length,
      newWords: session.exercises.filter((e) => e.isNew && !e.isRetry).length,
      missedWords: firstTryWrong.map(({ term, meaningEs }) => ({ term, meaningEs })),
      isNewStreakRecord: false,
    };
  }

  const handlers = [
    http.post(apiUrl('/study-sessions'), async ({ request }) => {
      const body = (await request.json()) as StartStudySessionBody;
      startRequests.push(body);
      // Si ya había una abierta, se devuelve tal cual (el back ignora tema y modo).
      if (created && session.status === 'open') return HttpResponse.json(session, { status: 200 });
      // Reto: 5 palabras del nivel siguiente, fuera del cupo (fase 7).
      if (body.mode === 'challenge') {
        if (challengeDone) return nothingToStudy('challenge-limit');
        if (!challengeWords) return nothingToStudy('no-challenge');
        created = true;
        session = newSession(CHALLENGE_SESSION_ID, null, writeWithoutExample);
        firstTryWrong = [];
        correctCount = 0;
        return HttpResponse.json(session, { status: 201 });
      }
      if (created && body.mode === 'extra' && body.topicId === undefined) {
        if (extraDone) return nothingToStudy('extra-limit');
        if (levelExhausted) return nothingToStudy('level-exhausted');
      }
      if (created && body.mode !== 'extra' && body.topicId === undefined && levelExhausted) {
        return nothingToStudy('level-exhausted');
      }
      if (created) {
        // La sesión del día ya se completó: el cupo está agotado y solo queda la extra.
        const nothingLeft =
          body.mode !== 'extra' ||
          unseenWords === 0 ||
          (body.topicId !== undefined && exhaustedTopicIds.includes(body.topicId));
        if (nothingLeft) {
          return errorBody(409, 'NOTHING_TO_STUDY', 'No hay nada que estudiar por ahora.');
        }
        session = newSession(EXTRA_SESSION_ID, body.topicId ?? null, writeWithoutExample);
        firstTryWrong = [];
        correctCount = 0;
        return HttpResponse.json(session, { status: 201 });
      }
      // Sesión nueva: con el tema pedido.
      created = true;
      session = { ...session, topicId: body.topicId ?? null };
      return HttpResponse.json(session, { status: 201 });
    }),
    http.get(apiUrl('/study-sessions/:id'), ({ params }) => {
      if (!UUID.test(String(params.id))) {
        return errorBody(400, 'VALIDATION_ERROR', 'Los datos enviados no son válidos.');
      }
      return params.id === session.id
        ? HttpResponse.json(session)
        : errorBody(404, 'SESSION_NOT_FOUND', 'La sesión no existe.');
    }),
    http.post(apiUrl('/study-sessions/:id/answers'), async ({ request }) => {
      const body = (await request.json()) as { exerciseId: string; answer: string };
      const result = answer(body.exerciseId, body.answer);
      return result instanceof Response ? result : HttpResponse.json(result, { status: 201 });
    }),
    http.post(apiUrl('/study-sessions/:id/complete'), () => {
      if (session.exercises.some((e) => !e.answered)) {
        return errorBody(409, 'SESSION_NOT_FINISHED', 'Aún quedan ejercicios.');
      }
      // Los logros solo vienen en el cierre que los desbloquea, no al repetirlo.
      const unlocked = session.status === 'open' ? newAchievements : [];
      // El cierre no suma puntos en Estudio; cuenta como actividad y evalúa logros.
      const progress = award(0, unlocked);
      if (session.status === 'open') {
        session = {
          ...session,
          status: 'completed',
          completedAt: '2026-12-10T15:10:00.000Z',
          summary: summary(),
        };
      }
      return HttpResponse.json({ summary: session.summary, newAchievements: unlocked, progress });
    }),
    http.get(apiUrl('/me/stats'), () => HttpResponse.json(toStats(user))),
    http.get(apiUrl('/dashboard'), () => {
      const done = session.status === 'completed';
      return HttpResponse.json(
        toDashboard({
          game: user,
          today: {
            openSessionId: created && !done ? session.id : null,
            // Tras completar la sesión del día no queda nada hasta el primer repaso.
            dueReviews: done ? 0 : 12,
            newWordsAvailable: done ? 0 : 10,
            nextReviewOn: done ? NEXT_REVIEW_ON : null,
            unseenWords,
          },
          // Al completar la sesión del día, hoy cuenta para la racha y se cumple esa meta.
          week: done
            ? defaultWeek.map((day) => (day.isToday ? { ...day, studied: true } : day))
            : undefined,
          dailyGoals: done
            ? {
                ...defaultDailyGoals,
                items: defaultDailyGoals.items.map((goal) =>
                  goal.id === 'session' ? { ...goal, done: goal.target, completed: true } : goal,
                ),
                completedCount: 1,
              }
            : undefined,
        }),
      );
    }),
  ];

  return {
    handlers,
    /** Responde directamente en el "servidor" (como si fuera otra pestaña). */
    answer,
    /** Recorre ejercicios en el servidor: `true` responde bien, `false` mal. */
    answerInOrder(outcomes: boolean[]) {
      outcomes.forEach((ok) => {
        const next = session.exercises.find((e) => !e.answered)!;
        const word = wordOf(next.exerciseId);
        const right = next.type === 'choice' ? correctOptionIds[next.exerciseId] : word.term;
        answer(next.exerciseId, ok ? right : 'wrong');
      });
    },
    /** Cierra la sesión en el servidor (todos los ejercicios deben estar respondidos). */
    complete() {
      session = {
        ...session,
        status: 'completed',
        completedAt: '2026-12-10T15:10:00.000Z',
        summary: summary(),
      };
    },
    get session() {
      return session;
    },
    startRequests,
    /** Estado de juego actual del usuario en el "servidor". */
    get stats() {
      return toStats(user);
    },
  };
}

/** Pista `write` como la calcula el back: largo sin espacios y largo de cada palabra. */
export function writeHintOf(answer: string) {
  const words = answer.trim().split(/\s+/);
  const wordLengths = words.map((w) => w.length);
  return {
    firstLetter: answer.trim().length > 1 ? answer.trim()[0] : null,
    length: wordLengths.reduce((a, b) => a + b, 0),
    wordCount: words.length,
    wordLengths,
  };
}
