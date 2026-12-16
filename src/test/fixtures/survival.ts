import { http, HttpResponse } from 'msw';
import type { AchievementDto } from '@/features/achievements/api';
import type {
  SurvivalAnswerBody,
  SurvivalAnswerResultDto,
  SurvivalExerciseDto,
  SurvivalRunDto,
  SurvivalStatusDto,
} from '@/features/survival/api';
import { apiUrl } from '@/test/server';
import { progressFixture } from './progress';
import { writeHintOf } from './study';
import { defaultSurvivalStatus } from './survival-status';

export { defaultSurvivalStatus, survivalStatusResolver } from './survival-status';

/* Imitación de `/survival` y `/survival-runs` (spec de la fase 2, corte 6). Solo para las pruebas. */

export const RUN_ID = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
export const NEXT_RUN_ID = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
export const POINTS_PER_CORRECT = 5;

/** `exampleEn: null`: palabra propia sin ejemplo (corte 7). */
type PoolWord = {
  term: string;
  meaningEs: string;
  exampleEn: string | null;
  type: 'choice' | 'write';
  /** La palabra acumula fallos: el ejercicio viene con `needsHint: true`. */
  needsHint?: boolean;
};

/** Palabras empezadas, en el orden en que salen. Las `choice` tienen la correcta en la opción 1. */
export const survivalWords: PoolWord[] = [
  {
    term: 'postpone',
    meaningEs: 'posponer',
    exampleEn: 'We had to postpone the meeting.',
    type: 'choice',
  },
  {
    term: 'deadline',
    meaningEs: 'fecha límite',
    exampleEn: 'The deadline is on Friday.',
    type: 'write',
  },
  {
    term: 'agenda',
    meaningEs: 'orden del día',
    exampleEn: "Let's look at the agenda for today.",
    type: 'choice',
  },
];

const distractors = ['equipaje', 'reunión', 'puntual'];

function exerciseFor(words: PoolWord[], index: number): SurvivalExerciseDto {
  const word = words[index];
  const exerciseId = `sx-${index + 1}`;
  const base = {
    exerciseId,
    isNew: false,
    isRetry: false,
    answered: false,
    presentation: null,
    needsHint: word.needsHint ?? false,
  };
  if (word.type === 'choice') {
    return {
      ...base,
      type: 'choice',
      word: { id: `w-${word.term}`, term: word.term, partOfSpeech: 'verb', cefrLevel: 'B1' },
      prompt: { exampleEn: word.exampleEn },
      options: [
        { id: `${exerciseId}-ok`, text: word.meaningEs },
        ...distractors.map((text, i) => ({ id: `${exerciseId}-x${i}`, text })),
      ],
      result: null,
      // Como el back: dos incorrectas, nunca la correcta (`-ok`).
      hint: { eliminatedOptionIds: [`${exerciseId}-x1`, `${exerciseId}-x2`] },
    };
  }
  return {
    ...base,
    type: 'write',
    word: { id: `w-${word.term}`, partOfSpeech: 'noun', cefrLevel: 'B1' },
    prompt: {
      exampleEnWithBlank: word.exampleEn?.replace(word.term, '____') ?? null,
      meaningEs: word.meaningEs,
      instruction: word.exampleEn ? null : `Escribe en inglés: ${word.meaningEs}`,
    },
    options: null,
    result: null,
    hint: { ...writeHintOf(word.term), exampleEs: null },
  };
}

const errorBody = (statusCode: number, code: string, message: string) =>
  HttpResponse.json({ statusCode, code, message }, { status: statusCode });

type SurvivalApiOptions = Partial<Omit<SurvivalStatusDto, 'openRunId'>> & {
  /** Vidas al empezar (y máximo). */
  maxLives?: number;
  /** Ya hay una partida abierta (`RUN_ID`) al cargar. */
  openRun?: boolean;
  /** Palabras de la partida, en orden; por defecto `survivalWords`. */
  words?: PoolWord[];
  /** Logros que desbloquea terminar la partida (`newAchievements`, corte 9). */
  newAchievements?: AchievementDto[];
  /** Racha que avanza con la primera respuesta (corte 5.1): `progress.streakExtended` y el bono diario. */
  streakOnFirstAnswer?: { currentStreak: number; dailyBonus: number };
};

/**
 * Imitación con estado: crea la partida (o devuelve la abierta), califica, quita vidas, termina por
 * vidas, por agotamiento o por abandono, otorga puntos y actualiza el récord.
 */
export function createSurvivalApi({
  maxLives = 5,
  openRun = false,
  words = survivalWords,
  newAchievements = [],
  streakOnFirstAnswer,
  ...statusOverrides
}: SurvivalApiOptions = {}) {
  const status: SurvivalStatusDto = { ...defaultSurvivalStatus, ...statusOverrides };
  let run: SurvivalRunDto | null = null;
  let used = 0;
  const answerBodies: SurvivalAnswerBody[] = [];
  let totalPoints = 400;
  let answersScored = 0;

  function newRun(id: string): SurvivalRunDto {
    used = 1;
    return {
      id,
      status: 'open',
      finishedReason: null,
      lives: maxLives,
      maxLives,
      score: 0,
      bestScore: status.bestScore,
      exercise: exerciseFor(words, 0),
      pointsAwarded: 0,
    };
  }
  if (openRun) {
    run = newRun(RUN_ID);
    status.openRunId = RUN_ID;
  }

  function finish(reason: SurvivalRunDto['finishedReason']): boolean {
    if (!run) return false;
    const isNewRecord = run.score > status.bestScore;
    if (isNewRecord) status.bestScore = run.score;
    run = {
      ...run,
      status: 'finished',
      finishedReason: reason,
      exercise: null,
      bestScore: status.bestScore,
      pointsAwarded: run.score * POINTS_PER_CORRECT,
    };
    status.openRunId = null;
    return isNewRecord;
  }

  function answer(body: SurvivalAnswerBody): SurvivalAnswerResultDto | Response {
    if (!run) return errorBody(404, 'SURVIVAL_RUN_NOT_FOUND', 'La partida no existe.');
    if (run.status === 'finished') {
      return errorBody(409, 'SURVIVAL_RUN_FINISHED', 'La partida ya terminó.');
    }
    const exercise = run.exercise!;
    if (body.exerciseId !== exercise.exerciseId) {
      return errorBody(409, 'EXERCISE_ALREADY_ANSWERED', 'Este ejercicio ya fue respondido.');
    }
    const word = words[used - 1];
    const correct =
      exercise.type === 'choice'
        ? body.answer === `${exercise.exerciseId}-ok`
        : body.answer.trim().toLowerCase() === word.term;
    // Corte 5.1: cada acierto acredita sus puntos al momento; `pointsAwarded` es lo de la partida.
    const credited = correct ? POINTS_PER_CORRECT : 0;
    totalPoints += credited;
    answersScored += 1;
    run = {
      ...run,
      lives: correct ? run.lives : run.lives - 1,
      score: correct ? run.score + 1 : run.score,
      pointsAwarded: run.pointsAwarded + credited,
    };
    let isNewRecord = false;
    if (run.lives === 0) isNewRecord = finish('lost');
    else if (used >= words.length) isNewRecord = finish('cleared');
    else {
      run = { ...run, exercise: exerciseFor(words, used) };
      used += 1;
    }
    const streak = streakOnFirstAnswer && answersScored === 1 ? streakOnFirstAnswer : null;
    const progress = progressFixture({
      pointsAwarded: credited,
      dailyBonus: streak?.dailyBonus ?? 0,
      totalPoints,
      gameLevel: 3,
      currentStreak: streak?.currentStreak ?? 3,
      streakExtended: streak !== null,
      newAchievements: run.status === 'finished' ? newAchievements : [],
    });
    return {
      correct,
      correctAnswer: {
        term: word.term,
        meaningEs: word.meaningEs,
        text: word.type === 'write' ? word.term : word.meaningEs,
      },
      lives: run.lives,
      score: run.score,
      finished: run.status === 'finished',
      finishedReason: run.finishedReason,
      pointsAwarded: run.pointsAwarded,
      isNewRecord,
      nextExercise: run.exercise,
      newAchievements: progress.newAchievements,
      progress,
    };
  }

  const findRun = (id: unknown) => (run && run.id === id ? run : null);

  const handlers = [
    http.get(apiUrl('/survival'), () => HttpResponse.json(status)),
    http.post(apiUrl('/survival-runs'), () => {
      if (!status.unlocked) {
        return errorBody(409, 'SURVIVAL_LOCKED', 'Aprende más palabras para desbloquear.');
      }
      if (run?.status === 'open') return HttpResponse.json(run, { status: 200 });
      run = newRun(run ? NEXT_RUN_ID : RUN_ID);
      status.openRunId = run.id;
      return HttpResponse.json(run, { status: 201 });
    }),
    http.get(apiUrl('/survival-runs/:id'), ({ params }) => {
      const found = findRun(params.id);
      return found
        ? HttpResponse.json(found)
        : errorBody(404, 'SURVIVAL_RUN_NOT_FOUND', 'La partida no existe.');
    }),
    http.post(apiUrl('/survival-runs/:id/answers'), async ({ request, params }) => {
      if (!findRun(params.id)) {
        return errorBody(404, 'SURVIVAL_RUN_NOT_FOUND', 'La partida no existe.');
      }
      const body = (await request.json()) as SurvivalAnswerBody;
      answerBodies.push(body);
      const result = answer(body);
      return result instanceof Response ? result : HttpResponse.json(result);
    }),
    http.post(apiUrl('/survival-runs/:id/abandon'), ({ params }) => {
      const found = findRun(params.id);
      if (!found) return errorBody(404, 'SURVIVAL_RUN_NOT_FOUND', 'La partida no existe.');
      if (found.status === 'finished') {
        return errorBody(409, 'SURVIVAL_RUN_FINISHED', 'La partida ya terminó.');
      }
      finish('abandoned');
      // Corte 5.1: los puntos ya se acreditaron; terminar solo registra el récord y los logros.
      const progress = progressFixture({
        pointsAwarded: 0,
        totalPoints,
        gameLevel: 3,
        newAchievements,
      });
      return HttpResponse.json({ ...run, newAchievements, progress });
    }),
  ];

  return {
    handlers,
    /** Responde en el "servidor" (como desde otra pestaña). */
    answer,
    answerBodies,
    get run() {
      return run;
    },
    get status() {
      return status;
    },
  };
}
