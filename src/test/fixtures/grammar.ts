import { http, HttpResponse } from 'msw';
import type { AchievementDto } from '@/features/achievements/api';
import type {
  GrammarAttemptDto,
  GrammarAttemptResultDto,
  GrammarLessonDto,
  GrammarLessonSummaryDto,
  SubmitGrammarAttemptBody,
} from '@/features/grammar/api';
import { apiUrl } from '@/test/server';

/* Imitación de `/grammar` (spec de la fase 2, corte 8). Solo para las pruebas. */

export const ATTEMPT_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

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

/** Intento de 2 ejercicios: un `choice` (correcta `am`, opción 1) y un `order`. */
const attempt: GrammarAttemptDto = {
  id: ATTEMPT_ID,
  lessonSlug: 'verb-to-be',
  total: 2,
  exercises: [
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
  ],
};

const correct = { g1: 'g1-a', g2: ['g2-c', 'g2-b', 'g2-a'] };

const wordText = (id: string) =>
  attempt.exercises
    .flatMap((exercise) => (exercise.type === 'choice' ? exercise.options : exercise.words))
    .find((token) => token.id === id)?.text ?? '';

type GrammarApiOptions = {
  /** Lecciones ya aprobadas al empezar. */
  passed?: number;
  /** El envío responde 409 `GRAMMAR_ATTEMPT_SUBMITTED` (el intento ya se envió en otra pestaña). */
  alreadySubmitted?: boolean;
  /** Logros que desbloquea enviar el intento (`newAchievements`, corte 9). */
  newAchievements?: AchievementDto[];
};

/** Imitación con estado: lección 1 abierta; aprobar (2/2) desbloquea la 2. */
export function createGrammarApi({
  passed = 0,
  alreadySubmitted = false,
  newAchievements = [],
}: GrammarApiOptions = {}) {
  let totalPoints = 420;
  let started = 0;
  const best = new Map<string, number>();
  let passedCount = passed;
  const submitted: SubmitGrammarAttemptBody[] = [];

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

  const handlers = [
    http.get(apiUrl('/grammar/lessons'), () => HttpResponse.json(summaries())),
    http.get(apiUrl('/grammar/lessons/:slug'), ({ params }) => {
      const summary = summaries().find((lesson) => lesson.slug === params.slug);
      if (!summary) {
        return HttpResponse.json(
          { statusCode: 404, code: 'GRAMMAR_LESSON_NOT_FOUND', message: 'No existe.' },
          { status: 404 },
        );
      }
      if (summary.status === 'locked') {
        return HttpResponse.json(
          { statusCode: 403, code: 'GRAMMAR_LESSON_LOCKED', message: 'Bloqueada.' },
          { status: 403 },
        );
      }
      return HttpResponse.json(detail(summary));
    }),
    http.post(apiUrl('/grammar/lessons/:slug/attempts'), () => {
      started += 1;
      return HttpResponse.json(attempt, { status: 201 });
    }),
    http.post(apiUrl('/grammar/attempts/:id/submit'), async ({ request }) => {
      const body = (await request.json()) as SubmitGrammarAttemptBody;
      submitted.push(body);
      if (alreadySubmitted) {
        return HttpResponse.json(
          {
            statusCode: 409,
            code: 'GRAMMAR_ATTEMPT_SUBMITTED',
            message: 'Este intento ya se envió.',
          },
          { status: 409 },
        );
      }
      const byId = new Map(body.answers.map((answer) => [answer.exerciseId, answer]));
      const ok1 = byId.get('g1')?.optionId === correct.g1;
      const ok2 = JSON.stringify(byId.get('g2')?.wordIds) === JSON.stringify(correct.g2);
      const score = Number(ok1) + Number(ok2);
      const isPass = score === 2;
      const firstPass = isPass && passedCount === 0;
      if (firstPass) passedCount = 1;
      const bestScore = Math.max(best.get('verb-to-be') ?? 0, score);
      best.set('verb-to-be', bestScore);
      const pointsAwarded = score * 5 + (firstPass ? 20 : 0);
      totalPoints += pointsAwarded;
      const result: GrammarAttemptResultDto = {
        score,
        total: 2,
        passed: isPass,
        pointsAwarded,
        firstPass,
        bestScore,
        unlockedLesson: firstPass ? { slug: 'articles', title: 'Artículos a / an / the' } : null,
        results: [
          {
            exerciseId: 'g1',
            type: 'choice',
            correct: ok1,
            answerGiven: wordText(byId.get('g1')?.optionId ?? ''),
            correctAnswer: 'am',
            explanationEs: 'Con I siempre se usa am.',
          },
          {
            exerciseId: 'g2',
            type: 'order',
            correct: ok2,
            answerGiven: (byId.get('g2')?.wordIds ?? []).map(wordText).join(' '),
            correctAnswer: 'she is tired',
            explanationEs: null,
          },
        ],
        stats: { totalPoints, gameLevel: 3 },
        newAchievements,
      };
      return HttpResponse.json(result);
    }),
  ];

  return {
    handlers,
    submitted,
    /** Intentos creados ("Practicar" o "Repetir"). */
    started: () => started,
  };
}
