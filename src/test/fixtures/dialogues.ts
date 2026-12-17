import { http, HttpResponse } from 'msw';
import { unlockLevelFor } from '@/shared/level';
import type { AchievementDto } from '@/features/achievements/api';
import type {
  DialogueChoiceBody,
  DialogueDetailDto,
  DialogueNodeDto,
  DialogueQuality,
  DialogueRunDto,
  DialogueRunSummaryDto,
  DialogueSummaryDto,
  DialogueTurnResultDto,
} from '@/features/dialogues/api';
import { apiUrl } from '@/test/server';
import { progressFixture } from './progress';

/* Imitación de `/dialogues` y `/dialogue-runs` (spec de la fase 3, corte 10). Solo para las pruebas. */

/** Logros nuevos del corte 10, con el formato de `newAchievements`. */
export function dialogueAchievement(
  code: 'dialogue-first' | 'dialogue-perfect' | 'dialogues-all',
): AchievementDto {
  const catalog = {
    'dialogue-first': ['Rompehielos', 'Completa un diálogo.', '💬'],
    'dialogue-perfect': ['Pico de oro', 'Consigue 3 estrellas en un diálogo.', '🎭'],
    'dialogues-all': ['Conversador', 'Completa todos los diálogos.', '🗣️'],
  } as const;
  const [name, description, icon] = catalog[code];
  return { code, name, description, icon };
}

const catalog: [string, string, DialogueSummaryDto['cefrLevel'], 'work' | 'daily'][] = [
  ['coffee-order', 'Pide un café', 'A1', 'daily'],
  ['meet-a-coworker', 'Conoce a un compañero', 'A1', 'work'],
  ['hotel-check-in', 'Registro en el hotel', 'A1', 'daily'],
  ['restaurant-dinner', 'Cena en un restaurante', 'A2', 'daily'],
  ['daily-standup', 'La reunión diaria (daily stand-up)', 'A2', 'work'],
  ['asking-directions', 'Pide indicaciones en la calle', 'A2', 'daily'],
  ['job-interview-intro', 'Entrevista: preséntate', 'B1', 'work'],
  ['bug-report-call', 'Explica un bug a un desarrollador', 'B1', 'work'],
  ['doctor-appointment', 'Cita con el médico', 'B1', 'daily'],
  ['airport-problem', 'Problema en el aeropuerto', 'B1', 'daily'],
  ['salary-negotiation', 'Negocia tu salario', 'B2', 'work'],
  ['client-demo', 'Presenta una demo a un cliente', 'B2', 'work'],
];

const character = { name: 'Sarah', roleEs: 'Reclutadora', avatar: '👩‍💼' };

/** Mejores estrellas por slug al empezar (los demás, sin jugar). */
const defaultBest: Record<string, number> = { 'coffee-order': 3, 'meet-a-coworker': 1 };

type Choice = { id: string; textEn: string; quality: DialogueQuality; feedbackEs: string };
type Node = { textEn: string; textEs: string; choices: Choice[]; next: string | null };

/**
 * Grafo corto (2 turnos) para todos los diálogos. Las opciones van en un orden fijo distinto en
 * cada nodo: en n1 la mejor es la 2; en n2, la 1.
 */
const graph: Record<string, Node> = {
  n1: {
    textEn: 'Hi! Thanks for coming in. Could you tell me a bit about yourself?',
    textEs: '¡Hola! Gracias por venir. ¿Podrías contarme un poco sobre ti?',
    next: 'n2',
    choices: [
      {
        id: 'c1-ok',
        textEn: 'Yes. I am engineer, five years.',
        quality: 'ok',
        feedbackEs: 'Se entiende, pero falta el artículo: I’m an engineer, y suena cortante.',
      },
      {
        id: 'c1-best',
        textEn: "Sure! I'm a QA engineer with five years of experience.",
        quality: 'best',
        feedbackEs: 'Natural y claro: saludas, dices tu rol y tu experiencia.',
      },
      {
        id: 'c1-wrong',
        textEn: 'No, thank you.',
        quality: 'wrong',
        feedbackEs: 'Suena a que rechazas la pregunta. En una entrevista siempre respondes.',
      },
    ],
  },
  n2: {
    textEn: 'Great. Why do you want to work with us?',
    textEs: 'Genial. ¿Por qué quieres trabajar con nosotros?',
    next: 'end',
    choices: [
      {
        id: 'c2-best',
        textEn: 'I love your product and I want to grow in a strong QA team.',
        quality: 'best',
        feedbackEs: 'Das una razón concreta y positiva.',
      },
      {
        id: 'c2-wrong',
        textEn: 'Because I need money.',
        quality: 'wrong',
        feedbackEs: 'Es sincero, pero en una entrevista suena poco profesional.',
      },
      {
        id: 'c2-ok',
        textEn: 'Your company is good.',
        quality: 'ok',
        feedbackEs: 'Correcto, pero muy general: di qué te gusta.',
      },
    ],
  },
};

const endNode: DialogueNodeDto = {
  nodeId: 'end',
  textEn: "Great talking to you! We'll be in touch soon.",
  textEs: '¡Un gusto hablar contigo! Te contactaremos pronto.',
  end: true,
  choices: [],
};

function toNode(nodeId: string): DialogueNodeDto {
  const node = graph[nodeId];
  if (!node) return endNode;
  return {
    nodeId,
    textEn: node.textEn,
    textEs: node.textEs,
    end: false,
    choices: node.choices.map(({ id, textEn }) => ({ id, textEn })),
  };
}

const POINTS: Record<DialogueQuality, number> = { best: 5, ok: 2, wrong: 0 };

type ServerRun = {
  id: string;
  slug: string;
  status: DialogueRunDto['status'];
  nodeId: string;
  qualities: DialogueQuality[];
};

type DialoguesApiOptions = {
  /** Partidas que ya existen en el servidor (para retomar al recargar). */
  runs?: ServerRun[];
  /** Responder 409 `DIALOGUE_RUN_FINISHED` al elegir (terminó en otra pestaña). */
  finishedElsewhere?: boolean;
  /** Logros que desbloquea el turno final. */
  newAchievements?: AchievementDto[];
  /** Racha que avanza con el primer turno (corte 5.1): `progress.streakExtended` y el bono diario. */
  streakOnFirstTurn?: { currentStreak: number; dailyBonus: number };
  /** Diálogos por encima del nivel de inglés (`locked`): empezarlos da 403 `CONTENT_LEVEL_LOCKED`. */
  lockedSlugs?: string[];
  /** Responder 403 `CONTENT_LEVEL_LOCKED` al empezar aunque el detalle diga otra cosa (nivel bajado en otra pestaña). */
  lockOnStart?: boolean;
};

export const RUN_ID = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';

/** Partida abierta en el segundo turno de `job-interview-intro` (ya respondió uno). */
export const midRun: ServerRun = {
  id: RUN_ID,
  slug: 'job-interview-intro',
  status: 'active',
  nodeId: 'n2',
  qualities: ['best'],
};

/** Imitación con estado: lista, detalle, partidas y turnos. */
export function createDialoguesApi({
  runs = [],
  finishedElsewhere = false,
  newAchievements = [],
  streakOnFirstTurn,
  lockedSlugs = [],
  lockOnStart = false,
}: DialoguesApiOptions = {}) {
  const serverRuns = new Map(
    runs.map((run) => [run.id, { ...run, qualities: [...run.qualities] }]),
  );
  const best = new Map(Object.entries(defaultBest));
  const completions = new Map<string, number>(
    Object.keys(defaultBest).map((slug) => [slug, 1] as const),
  );
  const choicesSent: DialogueChoiceBody[] = [];
  let created = 0;
  let totalPoints = 430;

  const summaries = (): DialogueSummaryDto[] =>
    catalog.map(([slug, title, cefrLevel, category], index) => ({
      slug,
      order: index + 1,
      title,
      cefrLevel,
      category,
      summaryEs: `Resumen de ${title}.`,
      character,
      recommended: cefrLevel === 'B1',
      levelState: lockedSlugs.includes(slug)
        ? 'locked'
        : cefrLevel === 'B2'
          ? 'challenge'
          : 'available',
      bestStars: best.get(slug) ?? null,
      completions: completions.get(slug) ?? 0,
      activeRunId:
        [...serverRuns.values()].find((run) => run.slug === slug && run.status === 'active')?.id ??
        null,
    }));

  const toRun = (run: ServerRun): DialogueRunDto => ({
    id: run.id,
    dialogueSlug: run.slug,
    status: run.status,
    character,
    turnCount: run.qualities.length,
    node: toNode(run.nodeId),
  });

  const error = (status: number, code: string, message: string) =>
    HttpResponse.json({ statusCode: status, code, message }, { status });

  const handlers = [
    http.get(apiUrl('/dialogues'), () => HttpResponse.json(summaries())),
    http.get(apiUrl('/dialogues/:slug'), ({ params }) => {
      const summary = summaries().find((item) => item.slug === params.slug);
      if (!summary) return error(404, 'DIALOGUE_NOT_FOUND', 'No existe el diálogo.');
      const detail: DialogueDetailDto = {
        ...summary,
        goalEs: 'Preséntate y explica tu experiencia con seguridad.',
      };
      return HttpResponse.json(detail);
    }),
    http.post(apiUrl('/dialogues/:slug/runs'), ({ params }) => {
      const slug = String(params.slug);
      const target = summaries().find((item) => item.slug === slug);
      if (lockOnStart || target?.levelState === 'locked') {
        return HttpResponse.json(
          {
            statusCode: 403,
            code: 'CONTENT_LEVEL_LOCKED',
            message: 'Este contenido está por encima de tu nivel de inglés.',
            // Como el back: el nivel del usuario con el que se abre como reto (el anterior).
            details: { requiredLevel: unlockLevelFor(target?.cefrLevel ?? 'C1') ?? 'A1' },
          },
          { status: 403 },
        );
      }
      created += 1;
      for (const run of serverRuns.values()) {
        if (run.slug === slug && run.status === 'active') run.status = 'abandoned';
      }
      const run: ServerRun = {
        id: `run-${created}`,
        slug,
        status: 'active',
        nodeId: 'n1',
        qualities: [],
      };
      serverRuns.set(run.id, run);
      return HttpResponse.json(toRun(run), { status: 201 });
    }),
    http.get(apiUrl('/dialogue-runs/:id'), ({ params }) => {
      const run = serverRuns.get(String(params.id));
      if (!run) return error(404, 'DIALOGUE_RUN_NOT_FOUND', 'No existe la partida.');
      return HttpResponse.json(toRun(run));
    }),
    http.post(apiUrl('/dialogue-runs/:id/choices'), async ({ params, request }) => {
      const body = (await request.json()) as DialogueChoiceBody;
      choicesSent.push(body);
      const run = serverRuns.get(String(params.id));
      if (!run) return error(404, 'DIALOGUE_RUN_NOT_FOUND', 'No existe la partida.');
      if (finishedElsewhere || run.status !== 'active') {
        return error(409, 'DIALOGUE_RUN_FINISHED', 'La partida ya terminó.');
      }
      const node = graph[run.nodeId];
      const choice = node?.choices.find((item) => item.id === body.choiceId);
      if (!node || !choice) return error(400, 'VALIDATION_ERROR', 'Opción no válida.');
      const bestChoice = node.choices.find((item) => item.quality === 'best')!;

      run.qualities.push(choice.quality);
      run.nodeId = node.next ?? 'end';
      const finished = !graph[run.nodeId];
      let summary: DialogueRunSummaryDto | null = null;
      if (finished) {
        run.status = 'completed';
        const points = run.qualities.reduce((sum, quality) => sum + POINTS[quality], 0);
        const ratio = points / (5 * run.qualities.length);
        const stars = ratio >= 0.9 ? 3 : ratio >= 0.6 ? 2 : 1;
        const firstCompletion = !completions.has(run.slug);
        completions.set(run.slug, (completions.get(run.slug) ?? 0) + 1);
        const bestStars = Math.max(best.get(run.slug) ?? 0, stars);
        best.set(run.slug, bestStars);
        summary = {
          points,
          bonus: firstCompletion ? 10 : 0,
          stars,
          bestStars,
          turns: run.qualities.length,
          bestCount: run.qualities.filter((quality) => quality === 'best').length,
          okCount: run.qualities.filter((quality) => quality === 'ok').length,
          wrongCount: run.qualities.filter((quality) => quality === 'wrong').length,
          firstCompletion,
        };
      }
      // Corte 5.1: cada turno acredita sus puntos; el final, además, el bono.
      const credited = POINTS[choice.quality] + (summary?.bonus ?? 0);
      totalPoints += credited;
      const streak = streakOnFirstTurn && choicesSent.length === 1 ? streakOnFirstTurn : null;
      const progress = progressFixture({
        pointsAwarded: credited,
        dailyBonus: streak?.dailyBonus ?? 0,
        totalPoints,
        gameLevel: 3,
        currentStreak: streak?.currentStreak ?? 3,
        streakExtended: streak !== null,
        newAchievements: finished ? newAchievements : [],
      });
      const result: DialogueTurnResultDto = {
        quality: choice.quality,
        feedbackEs: choice.feedbackEs,
        chosenTextEn: choice.textEn,
        bestTextEn: bestChoice.textEn,
        pointsAwarded: POINTS[choice.quality],
        node: toNode(run.nodeId),
        finished,
        summary,
        stats: { totalPoints, gameLevel: 3 },
        newAchievements: progress.newAchievements,
        progress,
      };
      return HttpResponse.json(result);
    }),
  ];

  return {
    handlers,
    choicesSent,
    /** Partidas creadas ("Empezar" o "Repetir"). */
    created: () => created,
  };
}
