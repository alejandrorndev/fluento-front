import { http, HttpResponse } from 'msw';
import { unlockLevelFor } from '@/shared/level';
import type { AchievementDto } from '@/features/achievements/api';
import type {
  StoryAnswerResultDto,
  StoryDecisionResultDto,
  StoryDetailDto,
  StoryEndingDto,
  StoryNodeDto,
  StoryOptionBody,
  StoryRunDto,
  StoryRunSummaryDto,
  StorySummaryDto,
} from '@/features/stories/api';
import type { CefrLevel } from '@/features/vocabulary/api';
import { apiUrl } from '@/test/server';
import { progressFixture } from './progress';

/* Imitación de `/stories` y `/story-runs` (spec de la fase 3, corte 11). Solo para las pruebas. */

/** Logros nuevos del corte 11, con el formato de `newAchievements`. */
export function storyAchievement(
  code: 'story-first' | 'story-all-endings' | 'stories-all',
): AchievementDto {
  const catalog = {
    'story-first': ['Lector', 'Llega a un final.', '📜'],
    'story-all-endings': ['Explorador', 'Descubre todos los finales de una historia.', '🗝️'],
    'stories-all': ['Cuentacuentos', 'Llega a un final en todas las historias.', '📚'],
  } as const;
  const [name, description, icon] = catalog[code];
  return { code, name, description, icon };
}

const catalog: [string, string, CefrLevel, string][] = [
  ['first-day-at-work', 'Primer día de trabajo', 'A1', '🏢'],
  ['the-birthday-cake', 'El pastel de cumpleaños', 'A1', '🎂'],
  ['the-lost-laptop', 'El portátil perdido', 'A2', '💻'],
  ['the-mountain-trip', 'La excursión a la montaña', 'A2', '⛰️'],
  ['the-friday-release', 'El lanzamiento del viernes', 'B1', '🐞'],
  ['a-flat-in-dublin', 'Un piso en Dublín', 'B1', '🏠'],
];

/** Los 3 finales del grafo de prueba, iguales en todas las historias. */
export const fixtureEndings: Record<string, StoryEndingDto> = {
  happy: { id: 'happy', titleEs: 'Final feliz', type: 'good' },
  'plan-b': { id: 'plan-b', titleEs: 'El plan B', type: 'neutral' },
  late: { id: 'late', titleEs: 'Demasiado tarde', type: 'bad' },
};

/** Finales descubiertos al empezar, por slug. */
const defaultFound: Record<string, string[]> = { 'the-lost-laptop': ['happy'] };

type Question = {
  promptEn: string;
  options: { id: string; text: string }[];
  answerId: string;
  explanationEs: string;
};
type Node = {
  paragraphsEn: string[];
  question: Question | null;
  decision: { promptEn: string; options: { id: string; textEn: string; next: string }[] } | null;
  ending: string | null;
};

/**
 * Grafo corto para todas las historias: s1 (pregunta, 2 decisiones) → s2-call (pregunta) o
 * s2-run (sin pregunta, 3 decisiones) → uno de los 3 finales. En s1 la correcta es la opción 2.
 */
const graph: Record<string, Node> = {
  s1: {
    paragraphsEn: [
      'Ana {{gets on|sube a|phrase}} the train at 8 a.m. She has a big {{presentation|presentación|noun}} today.',
      'She opens her bag to check her {{slides|diapositivas|noun}}... but her laptop isn’t there. She {{left|dejó|verb}} it on the train!',
    ],
    question: {
      promptEn: 'Why is today important for Ana?',
      options: [
        { id: 'q1-a', text: 'It is her birthday' },
        { id: 'q1-b', text: 'She has a big presentation' },
        { id: 'q1-c', text: 'She is on vacation' },
        { id: 'q1-d', text: 'She is starting a new job' },
      ],
      answerId: 'q1-b',
      explanationEs: 'El texto dice: “She has a big presentation today.”',
    },
    decision: {
      promptEn: "Ana's laptop is on the train. What should she do?",
      options: [
        { id: 'd1-call', textEn: 'Call the train company.', next: 's2-call' },
        { id: 'd1-run', textEn: 'Run back to the station.', next: 's2-run' },
      ],
    },
    ending: null,
  },
  's2-call': {
    paragraphsEn: [
      'Ana calls the train company. She {{waits|espera|verb}} for ten minutes. “Your train is going to Northgate, the last {{stop|parada|noun}},” a man says.',
    ],
    question: {
      promptEn: 'Where is the train going?',
      options: [
        { id: 'q2-a', text: 'To Northgate, the last stop' },
        { id: 'q2-b', text: 'Back to the café' },
        { id: 'q2-c', text: 'To City Bank' },
        { id: 'q2-d', text: 'To the airport' },
      ],
      answerId: 'q2-a',
      explanationEs: 'El hombre dice: “Your train is going to Northgate, the last stop”.',
    },
    decision: {
      promptEn: 'What does Ana do now?',
      options: [
        { id: 'd2-taxi', textEn: 'Take a taxi to Northgate.', next: 'end-happy' },
        { id: 'd2-wait', textEn: 'Wait at the café.', next: 'end-late' },
      ],
    },
    ending: null,
  },
  's2-run': {
    paragraphsEn: ['Ana runs back to the station, but the train is gone.'],
    question: null,
    decision: {
      promptEn: 'What now?',
      options: [
        { id: 'd3-happy', textEn: 'Ask the station staff for help.', next: 'end-happy' },
        { id: 'd3-planb', textEn: 'Prepare a plan B.', next: 'end-plan-b' },
        { id: 'd3-late', textEn: 'Go home.', next: 'end-late' },
      ],
    },
    ending: null,
  },
  'end-happy': {
    paragraphsEn: ['Ana gets her laptop back, and the presentation is a {{success|éxito|noun}}.'],
    question: null,
    decision: null,
    ending: 'happy',
  },
  'end-plan-b': {
    paragraphsEn: ['Ana presents from her phone. It is not perfect, but the client likes it.'],
    question: null,
    decision: null,
    ending: 'plan-b',
  },
  'end-late': {
    paragraphsEn: ['Ana arrives late, without her slides. The client is not happy.'],
    question: null,
    decision: null,
    ending: 'late',
  },
};

export function toStoryNode(nodeId: string): StoryNodeDto {
  const node = graph[nodeId];
  if (!node) throw new Error(`Nodo desconocido: ${nodeId}`);
  return {
    nodeId,
    paragraphsEn: node.paragraphsEn,
    question: node.question
      ? { promptEn: node.question.promptEn, options: node.question.options }
      : null,
    decision: node.decision
      ? {
          promptEn: node.decision.promptEn,
          options: node.decision.options.map(({ id, textEn }) => ({ id, textEn })),
        }
      : null,
    ending: node.ending ? fixtureEndings[node.ending] : null,
  };
}

const POINTS_PER_CORRECT = 5;
const NEW_ENDING_BONUS = 10;

export type ServerStoryRun = {
  id: string;
  slug: string;
  status: StoryRunDto['status'];
  nodeId: string;
  /** Opción con la que se respondió la pregunta del nodo actual, o `null`. */
  answeredWith: string | null;
  correctAnswers: number;
  questions: number;
};

type StoriesApiOptions = {
  /** Lecturas que ya existen en el servidor (para retomar al recargar). */
  runs?: ServerStoryRun[];
  /** Finales descubiertos al empezar, por slug (por defecto, "Final feliz" en the-lost-laptop). */
  found?: Record<string, string[]>;
  /** Responder 409 `STORY_RUN_FINISHED` al responder o decidir (terminó en otra pestaña). */
  finishedElsewhere?: boolean;
  /** Responder 400 `STORY_QUESTION_PENDING` al primer `decide` (el servidor no vio la respuesta). */
  questionPendingOnce?: boolean;
  /** Responder 409 `STORY_QUESTION_ALREADY_ANSWERED` al responder (respondida en otra pestaña). */
  answeredElsewhere?: boolean;
  /** Logros que desbloquea llegar a un final. */
  newAchievements?: AchievementDto[];
  /** Racha que avanza con la primera respuesta (corte 5.1): `progress.streakExtended` y el bono diario. */
  streakOnFirstAnswer?: { currentStreak: number; dailyBonus: number };
  /** Historias por encima del nivel de inglés (`locked`): empezarlas da 403 `CONTENT_LEVEL_LOCKED`. */
  lockedSlugs?: string[];
  /** Responder 403 `CONTENT_LEVEL_LOCKED` al empezar aunque el detalle diga otra cosa. */
  lockOnStart?: boolean;
};

export const STORY_RUN_ID = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';

/** Lectura abierta de `the-lost-laptop` en s2-call, con la pregunta sin responder. */
export const midStoryRun: ServerStoryRun = {
  id: STORY_RUN_ID,
  slug: 'the-lost-laptop',
  status: 'active',
  nodeId: 's2-call',
  answeredWith: null,
  correctAnswers: 1,
  questions: 1,
};

/** Imitación con estado: lista, detalle, lecturas, respuestas y decisiones. */
export function createStoriesApi({
  runs = [],
  found = defaultFound,
  finishedElsewhere = false,
  questionPendingOnce = false,
  answeredElsewhere = false,
  newAchievements = [],
  streakOnFirstAnswer,
  lockedSlugs = [],
  lockOnStart = false,
}: StoriesApiOptions = {}) {
  const serverRuns = new Map(runs.map((run) => [run.id, { ...run }]));
  const foundEndings = new Map(Object.entries(found).map(([slug, ids]) => [slug, [...ids]]));
  const answersSent: StoryOptionBody[] = [];
  const decisionsSent: StoryOptionBody[] = [];
  let created = 0;
  let pendingOnce = questionPendingOnce;
  let totalPoints = 400;

  const endingsTotal = Object.keys(fixtureEndings).length;
  const summaries = (): StorySummaryDto[] =>
    catalog.map(([slug, title, cefrLevel, cover], index) => ({
      slug,
      order: index + 1,
      title,
      cefrLevel,
      summaryEs: `Resumen de ${title}.`,
      cover,
      recommended: cefrLevel === 'A2',
      levelState: lockedSlugs.includes(slug)
        ? 'locked'
        : cefrLevel === 'B1'
          ? 'challenge'
          : 'available',
      endingsFound: foundEndings.get(slug)?.length ?? 0,
      endingsTotal,
      activeRunId:
        [...serverRuns.values()].find((run) => run.slug === slug && run.status === 'active')?.id ??
        null,
    }));

  const toRun = (run: ServerStoryRun): StoryRunDto => {
    const node = toStoryNode(run.nodeId);
    const question = graph[run.nodeId].question;
    const answer =
      question && run.answeredWith
        ? {
            optionId: run.answeredWith,
            correct: run.answeredWith === question.answerId,
            correctOptionId: question.answerId,
            correctAnswer: question.options.find((option) => option.id === question.answerId)!.text,
            explanationEs: question.explanationEs,
          }
        : null;
    return {
      id: run.id,
      storySlug: run.slug,
      status: run.status,
      // Como en el back: sin decisión si la lectura ya no está activa.
      node: run.status === 'active' ? node : { ...node, decision: null },
      answer,
      correctAnswers: run.correctAnswers,
      questions: run.questions,
    };
  };

  const error = (status: number, code: string, message: string) =>
    HttpResponse.json({ statusCode: status, code, message }, { status });
  const stats = () => ({ totalPoints, gameLevel: 3 });

  const handlers = [
    http.get(apiUrl('/stories'), () => HttpResponse.json(summaries())),
    http.get(apiUrl('/stories/:slug'), ({ params }) => {
      const summary = summaries().find((item) => item.slug === params.slug);
      if (!summary) return error(404, 'STORY_NOT_FOUND', 'No existe la historia.');
      const detail: StoryDetailDto = {
        ...summary,
        endings: (foundEndings.get(summary.slug) ?? []).map((id) => fixtureEndings[id]),
      };
      return HttpResponse.json(detail);
    }),
    http.post(apiUrl('/stories/:slug/runs'), ({ params }) => {
      const slug = String(params.slug);
      if (!catalog.some(([item]) => item === slug)) {
        return error(404, 'STORY_NOT_FOUND', 'No existe la historia.');
      }
      const target = summaries().find((item) => item.slug === slug);
      if (lockOnStart || target?.levelState === 'locked') {
        return HttpResponse.json(
          {
            statusCode: 403,
            code: 'CONTENT_LEVEL_LOCKED',
            message: 'Este contenido está por encima de tu nivel de inglés.',
            // Como el back: el nivel del usuario con el que se abre como reto (el anterior).
            details: { requiredLevel: unlockLevelFor(target?.cefrLevel ?? 'B2') ?? 'A1' },
          },
          { status: 403 },
        );
      }
      created += 1;
      for (const run of serverRuns.values()) {
        if (run.slug === slug && run.status === 'active') run.status = 'abandoned';
      }
      const run: ServerStoryRun = {
        id: `story-run-${created}`,
        slug,
        status: 'active',
        nodeId: 's1',
        answeredWith: null,
        correctAnswers: 0,
        questions: 0,
      };
      serverRuns.set(run.id, run);
      return HttpResponse.json(toRun(run), { status: 201 });
    }),
    http.get(apiUrl('/story-runs/:id'), ({ params }) => {
      const run = serverRuns.get(String(params.id));
      if (!run) return error(404, 'STORY_RUN_NOT_FOUND', 'No existe la lectura.');
      return HttpResponse.json(toRun(run));
    }),
    http.post(apiUrl('/story-runs/:id/answer'), async ({ params, request }) => {
      const body = (await request.json()) as StoryOptionBody;
      answersSent.push(body);
      const run = serverRuns.get(String(params.id));
      if (!run) return error(404, 'STORY_RUN_NOT_FOUND', 'No existe la lectura.');
      if (finishedElsewhere || run.status !== 'active') {
        return error(409, 'STORY_RUN_FINISHED', 'La lectura ya terminó.');
      }
      const question = graph[run.nodeId]?.question;
      if (!question) return error(400, 'VALIDATION_ERROR', 'Este nodo no tiene pregunta.');
      if (run.answeredWith || answeredElsewhere) {
        if (!run.answeredWith) {
          run.answeredWith = question.answerId;
          run.questions += 1;
          run.correctAnswers += 1;
        }
        return error(409, 'STORY_QUESTION_ALREADY_ANSWERED', 'Ya respondiste esta pregunta.');
      }
      if (!question.options.some((option) => option.id === body.optionId)) {
        return error(400, 'VALIDATION_ERROR', 'Opción no válida.');
      }
      const correct = body.optionId === question.answerId;
      run.answeredWith = body.optionId;
      run.questions += 1;
      if (correct) run.correctAnswers += 1;
      // Corte 5.1: cada respuesta acredita sus puntos al momento.
      const pointsAwarded = correct ? POINTS_PER_CORRECT : 0;
      totalPoints += pointsAwarded;
      const streak = streakOnFirstAnswer && answersSent.length === 1 ? streakOnFirstAnswer : null;
      const progress = progressFixture({
        pointsAwarded,
        dailyBonus: streak?.dailyBonus ?? 0,
        totalPoints,
        gameLevel: 3,
        currentStreak: streak?.currentStreak ?? 3,
        streakExtended: streak !== null,
      });
      const result: StoryAnswerResultDto = {
        correct,
        correctOptionId: question.answerId,
        correctAnswer: question.options.find((option) => option.id === question.answerId)!.text,
        explanationEs: question.explanationEs,
        pointsAwarded,
        stats: stats(),
        progress,
      };
      return HttpResponse.json(result);
    }),
    http.post(apiUrl('/story-runs/:id/decide'), async ({ params, request }) => {
      const body = (await request.json()) as StoryOptionBody;
      decisionsSent.push(body);
      const run = serverRuns.get(String(params.id));
      if (!run) return error(404, 'STORY_RUN_NOT_FOUND', 'No existe la lectura.');
      if (finishedElsewhere || run.status !== 'active') {
        return error(409, 'STORY_RUN_FINISHED', 'La lectura ya terminó.');
      }
      const node = graph[run.nodeId];
      if (pendingOnce || (node?.question && !run.answeredWith)) {
        pendingOnce = false;
        return error(400, 'STORY_QUESTION_PENDING', 'Primero responde la pregunta.');
      }
      const option = node?.decision?.options.find((item) => item.id === body.optionId);
      if (!option) return error(400, 'VALIDATION_ERROR', 'Opción no válida.');

      run.nodeId = option.next;
      run.answeredWith = null;
      const next = graph[run.nodeId];
      const finished = next.ending !== null;
      let summary: StoryRunSummaryDto | null = null;
      if (finished) {
        run.status = 'completed';
        const endingId = next.ending!;
        const list = foundEndings.get(run.slug) ?? [];
        const newEnding = !list.includes(endingId);
        if (newEnding) foundEndings.set(run.slug, [...list, endingId]);
        const bonus = newEnding ? NEW_ENDING_BONUS : 0;
        const points = run.correctAnswers * POINTS_PER_CORRECT;
        // Corte 5.1: los puntos de las preguntas ya se acreditaron; el final solo suma el bono.
        totalPoints += bonus;
        const ending = fixtureEndings[endingId];
        summary = {
          endingId,
          endingTitleEs: ending.titleEs,
          endingType: ending.type,
          newEnding,
          points,
          bonus,
          correctAnswers: run.correctAnswers,
          questions: run.questions,
          endingsFound: foundEndings.get(run.slug)!.length,
          endingsTotal,
        };
      }
      // Corte 5.1: `progress` siempre viene; en una decisión intermedia no otorga nada.
      const progress = progressFixture({
        pointsAwarded: summary?.bonus ?? 0,
        totalPoints,
        gameLevel: 3,
        newAchievements: summary ? newAchievements : [],
      });
      const result: StoryDecisionResultDto = {
        node: toStoryNode(run.nodeId),
        finished,
        summary,
        stats: stats(),
        newAchievements: progress.newAchievements,
        progress,
      };
      return HttpResponse.json(result);
    }),
  ];

  return {
    handlers,
    answersSent,
    decisionsSent,
    /** Lecturas creadas ("Empezar a leer" o "Leer otra vez"). */
    created: () => created,
  };
}
