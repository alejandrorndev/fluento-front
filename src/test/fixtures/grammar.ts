import { http, HttpResponse } from 'msw';
import { unlockLevelFor } from '@/shared/level';
import type { AchievementDto } from '@/features/achievements/api';
import type {
  GrammarAnswerDto,
  GrammarAnswerResultDto,
  GrammarAttemptDto,
  GrammarAttemptResultDto,
  GrammarExerciseResultDto,
  GrammarLessonDto,
  GrammarLessonSummaryDto,
} from '@/features/grammar/api';
import type { ProgressUpdateDto } from '@/shared/progress/api-types';
import { apiUrl } from '@/test/server';

/* Imitación de `/grammar` (spec de la fase 2, corte 8; respuestas por ejercicio del corte 5.1). */

export const ATTEMPT_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
/** Intento creado con "Repetir" tras terminar el primero. */
export const SECOND_ATTEMPT_ID = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';

const titles: [string, string, 'A1' | 'A2' | 'B1'][] = [
  ['verb-to-be', 'El verbo to be', 'A1'],
  ['articles', 'Artículos a / an / the', 'A1'],
  ['present-simple', 'Presente simple', 'A1'],
  ['prepositions-time-place', 'Preposiciones in / on / at', 'A1'],
  ['present-continuous', 'Presente continuo', 'A2'],
  ['past-simple', 'Pasado simple', 'A2'],
  ['comparatives-superlatives', 'Comparativos y superlativos', 'A2'],
  ['future-will-going-to', 'Futuro: will y going to', 'A2'],
  ['modals', 'Can, should, must, have to', 'B1'],
  ['present-perfect', 'Presente perfecto', 'B1'],
  ['conditionals-0-1', 'Condicionales cero y primero', 'B1'],
  ['passive-voice', 'Voz pasiva', 'B1'],
];

/** Ejercicios del intento: un `choice` (correcta `am`, opción 1) y un `order`. */
const baseExercises: GrammarAttemptDto['exercises'] = [
  {
    exerciseId: 'g1',
    type: 'choice',
    promptEn: 'I ___ a software tester.',
    options: [
      { id: 'g1-a', text: 'am' },
      { id: 'g1-b', text: 'is' },
      { id: 'g1-c', text: 'are' },
      { id: 'g1-d', text: 'be' },
    ],
  },
  {
    exerciseId: 'g2',
    type: 'order',
    promptEs: 'Ordena: Ella está cansada.',
    words: [
      { id: 'g2-a', text: 'tired' },
      { id: 'g2-b', text: 'is' },
      { id: 'g2-c', text: 'she' },
    ],
  },
];

/** `choice` extra (`g3`, `g4`…) para intentos más largos: correcta `are`, opción 1. */
const extraChoice = (n: number): GrammarAttemptDto['exercises'][number] => ({
  exerciseId: `g${n}`,
  type: 'choice',
  promptEn: 'They ___ at the office.',
  options: [
    { id: `g${n}-a`, text: 'are' },
    { id: `g${n}-b`, text: 'is' },
    { id: `g${n}-c`, text: 'am' },
    { id: `g${n}-d`, text: 'be' },
  ],
});
const extraPool = Array.from({ length: 8 }, (_, index) => extraChoice(index + 3));

const correct = { g2: ['g2-c', 'g2-b', 'g2-a'] };
const POINTS_PER_CORRECT = 5;
const FIRST_PASS_BONUS = 20;
const DAILY_BONUS = 30;

const wordText = (id: string) =>
  [...baseExercises, ...extraPool]
    .flatMap((exercise) => (exercise.type === 'choice' ? exercise.options : exercise.words))
    .find((token) => token.id === id)?.text ?? '';

const errorBody = (statusCode: number, code: string, message: string, details?: object) =>
  HttpResponse.json({ statusCode, code, message, details }, { status: statusCode });

const levelLocked = (requiredLevel: string) =>
  errorBody(403, 'CONTENT_LEVEL_LOCKED', 'Aún no llegas a ese nivel de inglés.', { requiredLevel });

/** Traducción de la frase de `g1` (`translationEs` del resultado). */
const G1_TRANSLATION = 'Soy probador de software.';

/** Corrige una respuesta como el back; `translationEs` solo en `choice`. */
function grade(
  answer: GrammarAnswerDto,
  translationEs: string | null = G1_TRANSLATION,
): GrammarExerciseResultDto {
  if (answer.exerciseId !== 'g2') {
    const isFirst = answer.exerciseId === 'g1';
    return {
      exerciseId: answer.exerciseId,
      type: 'choice',
      correct: answer.optionId === `${answer.exerciseId}-a`,
      answerGiven: wordText(answer.optionId ?? ''),
      correctAnswer: isFirst ? 'am' : 'are',
      explanationEs: 'Con I siempre se usa am.',
      translationEs,
    };
  }
  return {
    exerciseId: 'g2',
    type: 'order',
    correct: JSON.stringify(answer.wordIds) === JSON.stringify(correct.g2),
    answerGiven: (answer.wordIds ?? []).map(wordText).join(' '),
    correctAnswer: 'she is tired',
    explanationEs: null,
    translationEs: null,
  };
}

type LessonLevel = Pick<GrammarLessonSummaryDto, 'levelState' | 'review'>;

/** Usuario de nivel de inglés A2: las A1 son repaso, las A2 suyas y las B1 reto. */
export const A2_LEVELS: Record<string, LessonLevel> = {
  'verb-to-be': { levelState: 'available', review: true },
  articles: { levelState: 'available', review: true },
  'present-simple': { levelState: 'available', review: true },
  'prepositions-time-place': { levelState: 'available', review: true },
  modals: { levelState: 'challenge', review: false },
  'present-perfect': { levelState: 'challenge', review: false },
  'conditionals-0-1': { levelState: 'challenge', review: false },
  'passive-voice': { levelState: 'challenge', review: false },
};

/**
 * Usuario de nivel de inglés A1: las A2 son reto y las B1 quedan bloqueadas por nivel; se
 * desbloquean (como reto) al llegar a A2, que es el `requiredLevel` del 403.
 */
export const A1_LEVELS: Record<string, LessonLevel> = {
  'present-continuous': { levelState: 'challenge', review: false },
  'past-simple': { levelState: 'challenge', review: false },
  'comparatives-superlatives': { levelState: 'challenge', review: false },
  'future-will-going-to': { levelState: 'challenge', review: false },
  modals: { levelState: 'locked', review: false },
  'present-perfect': { levelState: 'locked', review: false },
  'conditionals-0-1': { levelState: 'locked', review: false },
  'passive-voice': { levelState: 'locked', review: false },
};

type GrammarApiOptions = {
  /** Estado por nivel de inglés de cada lección (por defecto todas `available`, sin repaso). */
  levels?: Record<string, LessonLevel>;
  /** `POST .../attempts` responde 403 `CONTENT_LEVEL_LOCKED` (el nivel bajó tras abrir la lección). */
  startLevelLocked?: boolean;
  /** Lecciones ya aprobadas al empezar. */
  passed?: number;
  /** El cierre responde 409 `GRAMMAR_ATTEMPT_SUBMITTED` (el intento ya se terminó en otra pestaña). */
  alreadySubmitted?: boolean;
  /** Logros que desbloquea terminar el intento (`newAchievements`, corte 9). */
  newAchievements?: AchievementDto[];
  /** Ya hay un intento abierto en la lección 1 con estas respuestas guardadas. */
  openAttemptAnswers?: GrammarAnswerDto[];
  /** El usuario ya practicó hoy: ninguna respuesta mueve la racha. */
  studiedToday?: boolean;
  /** `translationEs` de `choice` (null: como un intento antiguo, sin traducción). */
  translation?: string | null;
  /** Ejercicios `choice` extra tras los dos de siempre (para intentos más largos). */
  extraChoices?: number;
};

/** Imitación con estado: lección 1 abierta; aprobar (2/2) desbloquea la 2. */
export function createGrammarApi({
  passed = 0,
  alreadySubmitted = false,
  newAchievements = [],
  openAttemptAnswers,
  studiedToday = true,
  translation = G1_TRANSLATION,
  extraChoices = 0,
  levels = {},
  startLevelLocked = false,
}: GrammarApiOptions = {}) {
  const exercises = [...baseExercises, ...extraPool.slice(0, extraChoices)];
  const gradeAnswer = (answer: GrammarAnswerDto) => grade(answer, translation);
  let totalPoints = 420;
  let currentStreak = 4;
  let practicedToday = studiedToday;
  let started = 0;
  const best = new Map<string, number>();
  let passedCount = passed;
  /** Cuerpos de `POST /grammar/attempts/:id/answers`, en orden. */
  const answered: GrammarAnswerDto[] = [];
  /** Cuerpos de `POST /grammar/attempts/:id/submit`. */
  const submitted: unknown[] = [];
  /** `GET /grammar/attempts/:id` pedidos. */
  const fetched: string[] = [];

  type Attempt = { id: string; status: 'open' | 'submitted'; results: GrammarExerciseResultDto[] };
  let attempt: Attempt | null = null;
  const pointsOf = (results: GrammarExerciseResultDto[]) =>
    results.filter((result) => result.correct).length * POINTS_PER_CORRECT;

  /** Como `ProgressAwardService.award`; terminar con `{}` no cuenta como actividad del día. */
  function award(points: number, achievements: AchievementDto[] = [], activity = true) {
    const first = activity && !practicedToday;
    const dailyBonus = first ? DAILY_BONUS : 0;
    if (first) currentStreak += 1;
    if (activity) practicedToday = true;
    totalPoints += points + dailyBonus;
    const progress: ProgressUpdateDto = {
      pointsAwarded: points,
      dailyBonus,
      totalPoints,
      gameLevel: 3,
      currentStreak,
      streakExtended: first,
      newAchievements: achievements,
    };
    return progress;
  }

  if (openAttemptAnswers) {
    attempt = { id: ATTEMPT_ID, status: 'open', results: openAttemptAnswers.map(gradeAnswer) };
    started = 1;
  }

  const toDto = (current: Attempt, bonus = 0): GrammarAttemptDto => ({
    id: current.id,
    lessonSlug: 'verb-to-be',
    total: exercises.length,
    status: current.status,
    exercises,
    results: current.results,
    attemptPoints: pointsOf(current.results) + bonus,
  });

  const openAttemptId = () => (attempt?.status === 'open' ? attempt.id : null);

  const summaries = (): GrammarLessonSummaryDto[] =>
    titles.map(([slug, title, cefrLevel], index) => ({
      slug,
      order: index + 1,
      title,
      cefrLevel,
      summaryEs: `Resumen de ${title}.`,
      status: index < passedCount ? 'passed' : index === passedCount ? 'available' : 'locked',
      bestScore: best.get(slug) ?? (index < passedCount ? 10 : null),
      total: index === 0 ? 2 : 10,
      openAttemptId: index === 0 ? openAttemptId() : null,
      levelState: levels[slug]?.levelState ?? 'available',
      review: levels[slug]?.review ?? false,
    }));

  const detail = (summary: GrammarLessonSummaryDto): GrammarLessonDto => ({
    ...summary,
    explanationEs: ['El verbo to be significa ser o estar.', 'Tiene tres formas: am, is y are.'],
    table: {
      headers: ['Sujeto', 'Afirmativo', 'Negativo'],
      rows: [
        ['I', 'am', 'am not'],
        ['He / She / It', 'is', "isn't"],
      ],
    },
    examples: [{ en: 'She {{is}} a developer.', es: 'Ella es desarrolladora.' }],
  });

  const findAttempt = (id: unknown) => (attempt && attempt.id === id ? attempt : null);

  const handlers = [
    http.get(apiUrl('/grammar/lessons'), () => HttpResponse.json(summaries())),
    http.get(apiUrl('/grammar/lessons/:slug'), ({ params }) => {
      const summary = summaries().find((lesson) => lesson.slug === params.slug);
      if (!summary) return errorBody(404, 'GRAMMAR_LESSON_NOT_FOUND', 'No existe.');
      // Como el back: bloqueada por nivel se puede ver (200 con `levelState: 'locked'`); el 403
      // `CONTENT_LEVEL_LOCKED` solo llega al crear un intento.
      if (summary.levelState !== 'locked' && summary.status === 'locked') {
        return errorBody(403, 'GRAMMAR_LESSON_LOCKED', 'Bloqueada.');
      }
      return HttpResponse.json(detail(summary));
    }),
    http.post(apiUrl('/grammar/lessons/:slug/attempts'), ({ params }) => {
      if (startLevelLocked) return levelLocked('B1');
      const target = summaries().find((lesson) => lesson.slug === params.slug);
      // Como el back: el nivel del usuario con el que se abre como reto (el anterior).
      if (target?.levelState === 'locked') {
        return levelLocked(unlockLevelFor(target.cefrLevel) ?? 'A1');
      }
      // Con uno abierto, el back devuelve ese (200) con lo ya respondido.
      if (attempt?.status === 'open') return HttpResponse.json(toDto(attempt), { status: 200 });
      started += 1;
      attempt = { id: started === 1 ? ATTEMPT_ID : SECOND_ATTEMPT_ID, status: 'open', results: [] };
      return HttpResponse.json(toDto(attempt), { status: 201 });
    }),
    http.get(apiUrl('/grammar/attempts/:id'), ({ params }) => {
      fetched.push(String(params.id));
      const current = findAttempt(params.id);
      if (!current) return errorBody(404, 'GRAMMAR_ATTEMPT_NOT_FOUND', 'El intento no existe.');
      return HttpResponse.json(toDto(current));
    }),
    http.post(apiUrl('/grammar/attempts/:id/answers'), async ({ params, request }) => {
      const body = (await request.json()) as GrammarAnswerDto;
      answered.push(body);
      const current = findAttempt(params.id);
      if (!current) return errorBody(404, 'GRAMMAR_ATTEMPT_NOT_FOUND', 'El intento no existe.');
      if (current.status === 'submitted') {
        return errorBody(409, 'GRAMMAR_ATTEMPT_SUBMITTED', 'Este intento ya se terminó.');
      }
      if (current.results.some((result) => result.exerciseId === body.exerciseId)) {
        return errorBody(409, 'EXERCISE_ALREADY_ANSWERED', 'Ya respondiste este ejercicio.');
      }
      const result = gradeAnswer(body);
      current.results = exercises
        .map((exercise) =>
          exercise.exerciseId === body.exerciseId
            ? result
            : current.results.find((item) => item.exerciseId === exercise.exerciseId),
        )
        .filter((item): item is GrammarExerciseResultDto => item !== undefined);
      const pointsAwarded = result.correct ? POINTS_PER_CORRECT : 0;
      const response: GrammarAnswerResultDto = {
        result,
        pointsAwarded,
        answered: current.results.length,
        total: exercises.length,
        attemptPoints: pointsOf(current.results),
        progress: award(pointsAwarded),
      };
      return HttpResponse.json(response, { status: 201 });
    }),
    http.post(apiUrl('/grammar/attempts/:id/submit'), async ({ params, request }) => {
      submitted.push(await request.json());
      const current = findAttempt(params.id);
      if (alreadySubmitted || current?.status === 'submitted') {
        if (current) current.status = 'submitted';
        return errorBody(409, 'GRAMMAR_ATTEMPT_SUBMITTED', 'Este intento ya se terminó.');
      }
      if (!current) return errorBody(404, 'GRAMMAR_ATTEMPT_NOT_FOUND', 'El intento no existe.');
      if (current.results.length < exercises.length) {
        return errorBody(400, 'VALIDATION_ERROR', 'Falta la respuesta de un ejercicio.');
      }
      current.status = 'submitted';
      const score = current.results.filter((result) => result.correct).length;
      const isPass = score === exercises.length;
      const firstPass = isPass && passedCount === 0;
      if (firstPass) passedCount = 1;
      const bestScore = Math.max(best.get('verb-to-be') ?? 0, score);
      best.set('verb-to-be', bestScore);
      const bonus = firstPass ? FIRST_PASS_BONUS : 0;
      const progress = award(bonus, newAchievements, false);
      const result: GrammarAttemptResultDto = {
        score,
        total: exercises.length,
        passed: isPass,
        pointsAwarded: bonus,
        attemptPoints: pointsOf(current.results) + bonus,
        firstPass,
        bestScore,
        unlockedLesson: firstPass ? { slug: 'articles', title: 'Artículos a / an / the' } : null,
        results: current.results,
        stats: { totalPoints, gameLevel: 3 },
        newAchievements,
        progress,
      };
      return HttpResponse.json(result);
    }),
  ];

  return {
    handlers,
    answered,
    submitted,
    fetched,
    /** Intentos creados ("Practicar" o "Repetir"). */
    started: () => started,
    /** Total de puntos del usuario en el "servidor". */
    totalPoints: () => totalPoints,
    /** Responde en el "servidor" (como si fuera otra pestaña). */
    answerElsewhere(body: GrammarAnswerDto) {
      if (attempt) attempt.results = [...attempt.results, gradeAnswer(body)];
    },
  };
}
