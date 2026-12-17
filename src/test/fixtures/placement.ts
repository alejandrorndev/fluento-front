import { http, HttpResponse } from 'msw';
import type { MeDto } from '@/features/profile/api';
import type {
  ApplyPlacementDto,
  PlacementAnswerDto,
  PlacementStageResultDto,
  PlacementApplied,
  PlacementAttemptDto,
  PlacementItemDto,
  PlacementLastResultDto,
  PlacementLevel,
  PlacementResultDto,
  PlacementStatusDto,
  PlacementSuggestion,
  StartPlacementDto,
} from '@/features/placement/api';
import { registeredMe } from '@/test/fixtures/auth';
import { apiUrl } from '@/test/server';

/* Imitación de `/placement` (fase 7.3) con un banco simulado de 12 + 12 ítems. */

export const PLACEMENT_ATTEMPT_ID = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
/** Texto del audio del ítem de escucha: nunca debe aparecer en pantalla. */
export const LISTENING_AUDIO = 'The meeting starts at nine o’clock in room two.';

const LEVELS: PlacementLevel[] = ['A1', 'A2', 'B1', 'B2'];

function choiceItem(id: string, prompt: string, skill: PlacementItemDto['skill'] = 'grammar') {
  return {
    id,
    skill,
    prompt,
    passage: null,
    audioText: null,
    options: ['one', 'two', 'three', 'four'].map((word, index) => ({
      optionId: `${id}-o${index + 1}`,
      text: `${word} (${id})`,
    })),
  } satisfies PlacementItemDto;
}

/** Etapa 1: 12 ítems; el 2 es de lectura y el 3 de escucha. */
export function stage1Items(listening = true): PlacementItemDto[] {
  return Array.from({ length: 12 }, (_, index) => {
    const id = `s1-${index + 1}`;
    if (index === 1) {
      return {
        ...choiceItem(id, 'Where is Ana going?', 'reading'),
        passage: 'Hi Carlos, I am going to Medellín on Friday for a work meeting.',
      };
    }
    if (index === 2) {
      return listening
        ? {
            ...choiceItem(id, 'When does the meeting start?', 'listening'),
            audioText: LISTENING_AUDIO,
          }
        : {
            ...choiceItem(`${id}-r`, 'What time does the class start?', 'reading'),
            passage: 'The English class starts at seven o’clock in the evening.',
          };
    }
    return choiceItem(
      id,
      `She ___ to work every day. (${id})`,
      index % 2 ? 'vocabulary' : 'grammar',
    );
  });
}

/** Etapa 2: 12 ítems de gramática y vocabulario. */
export function stage2Items(): PlacementItemDto[] {
  return Array.from({ length: 12 }, (_, index) =>
    choiceItem(`s2-${index + 1}`, `If I ___ more time, I would travel. (s2-${index + 1})`),
  );
}

export function placementResult(overrides: Partial<PlacementResultDto> = {}): PlacementResultDto {
  const level = overrides.level ?? 'B1';
  const capped = overrides.capped ?? false;
  return {
    level,
    label: capped ? `${level} o superior` : level,
    capped,
    perLevel: LEVELS.map((level, index) => ({ level, correct: 3 - Math.min(index, 3), asked: 3 })),
    perSkill: [
      { skill: 'grammar', correct: 6, asked: 9 },
      { skill: 'vocabulary', correct: 5, asked: 9 },
      { skill: 'reading', correct: 2, asked: 3 },
      { skill: 'listening', correct: 1, asked: 3 },
    ],
    listeningIncluded: true,
    currentLevel: 'A1',
    suggestion: 'raise',
    ...overrides,
  };
}

type PlacementApiOptions = {
  /** Fecha desde la que se puede repetir: `GET /status` la devuelve y `POST /attempts` da 409. */
  canStartAt?: string | null;
  lastResult?: PlacementLastResultDto | null;
  /** Hay un intento abierto con estas respuestas ya dadas en la etapa 1. */
  openAnswered?: number;
  /** El intento abierto está en la etapa 2, con estas respuestas de la etapa 2. */
  openStage2Answered?: number;
  suggestion?: PlacementSuggestion;
  resultLevel?: PlacementLevel;
  capped?: boolean;
  /** Usuario de la sesión; `apply` con `accept: true` le cambia el nivel. */
  me?: MeDto;
  alreadyApplied?: boolean;
  /** Hay un intento terminado (el de `PLACEMENT_ATTEMPT_ID`), con esta decisión ya tomada. */
  finished?: { applied: PlacementApplied | null };
  /** 503 `PLACEMENT_UNAVAILABLE` al empezar o al responder. */
  unavailable?: 'start' | 'answer';
  /**
   * El intento abierto caduca (más de 24 horas) justo al responder o al pedir el resultado: el back
   * lo marca `abandoned` y responde 404 `PLACEMENT_ATTEMPT_NOT_FOUND` (también en `finish`).
   */
  expiresOn?: 'answer' | 'finish';
  /** Las primeras N llamadas a `finish` dan 409 `PLACEMENT_INCOMPLETE` aunque esté todo respondido. */
  finishFailures?: number;
  /** Desde la N-ésima (contando desde 1), `GET /attempts/:id` da 500. */
  fetchFailsFrom?: number;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function createPlacementApi({
  canStartAt = null,
  lastResult = null,
  openAnswered,
  openStage2Answered,
  suggestion = 'raise',
  resultLevel = 'B1',
  capped = false,
  me = registeredMe,
  alreadyApplied = false,
  finished,
  unavailable,
  expiresOn,
  finishFailures = 0,
  fetchFailsFrom,
}: PlacementApiOptions = {}) {
  const starts: StartPlacementDto[] = [];
  const answers: PlacementAnswerDto[] = [];
  const applies: ApplyPlacementDto[] = [];
  const fetched: string[] = [];
  let finishes = 0;

  const STAGE_SIZE = 12;
  const TOTAL = STAGE_SIZE * 2;
  type Attempt = {
    stage: 1 | 2;
    listening: boolean;
    items: PlacementItemDto[];
    answered: string[];
    result: PlacementResultDto | null;
    applied: PlacementApplied | null;
    abandoned?: boolean;
  };
  let attempt: Attempt | null = null;
  const makeResult = (listeningIncluded = true) =>
    placementResult({
      level: resultLevel,
      capped,
      suggestion,
      currentLevel: me.cefrLevel,
      listeningIncluded,
      ...(listeningIncluded ? {} : { perSkill: placementResult().perSkill.slice(0, 3) }),
    });
  if (finished) {
    attempt = {
      stage: 2,
      listening: true,
      items: stage2Items(),
      answered: stage2Items().map((i) => i.id),
      result: makeResult(),
      applied: finished.applied,
    };
  } else if (openStage2Answered !== undefined) {
    const items = stage2Items();
    attempt = {
      stage: 2,
      listening: true,
      items,
      answered: items.slice(0, openStage2Answered).map((i) => i.id),
      result: null,
      applied: null,
    };
  } else if (openAnswered !== undefined) {
    const items = stage1Items();
    attempt = {
      stage: 1,
      listening: true,
      items,
      answered: items.slice(0, openAnswered).map((i) => i.id),
      result: null,
      applied: null,
    };
  }

  const answeredCount = (current: Attempt) =>
    (current.stage === 2 ? STAGE_SIZE : 0) + current.answered.length;
  const readyToFinish = (current: Attempt) =>
    !current.result && current.stage === 2 && current.answered.length === current.items.length;

  const statusOf = (current: Attempt): PlacementAttemptDto['status'] => {
    if (current.abandoned) return 'abandoned';
    if (current.result) return 'finished';
    return current.stage === 1 ? 'stage1' : 'stage2';
  };

  // Como el back: un intento que ya no está abierto trae `stage: null` e `items: []`; uno
  // terminado, además, su resultado.
  const toDto = (current: Attempt): PlacementAttemptDto => {
    const open = !current.result && !current.abandoned;
    return {
      id: PLACEMENT_ATTEMPT_ID,
      status: statusOf(current),
      stage: open ? current.stage : null,
      listeningIncluded: current.listening,
      items: open ? current.items : [],
      answeredItemIds: open ? current.answered : [],
      answeredCount: current.result ? TOTAL : answeredCount(current),
      totalItems: TOTAL,
      readyToFinish: open && readyToFinish(current),
      startedAt: '2026-12-16T10:00:00.000Z',
      finishedAt: current.result ? '2026-12-16T10:12:00.000Z' : null,
      result: current.result,
      applied: current.applied,
    };
  };

  const error = (status: number, code: string, details?: unknown) =>
    HttpResponse.json({ statusCode: status, code, message: `Error ${code}.`, details }, { status });

  const handlers = [
    http.get(apiUrl('/placement/status'), () =>
      HttpResponse.json<PlacementStatusDto>({
        openAttemptId:
          attempt && !attempt.result && !attempt.abandoned ? PLACEMENT_ATTEMPT_ID : null,
        lastResult,
        canStartAt,
      }),
    ),
    http.post(apiUrl('/placement/attempts'), async ({ request }) => {
      const body = (await request.json()) as StartPlacementDto;
      starts.push(body);
      if (unavailable === 'start') return error(503, 'PLACEMENT_UNAVAILABLE');
      if (attempt && !attempt.result && !attempt.abandoned) {
        return HttpResponse.json(toDto(attempt), { status: 200 });
      }
      if (canStartAt) return error(409, 'PLACEMENT_COOLDOWN', { canStartAt });
      attempt = {
        stage: 1,
        listening: body.listening,
        items: stage1Items(body.listening),
        answered: [],
        result: null,
        applied: null,
      };
      return HttpResponse.json(toDto(attempt), { status: 201 });
    }),
    http.get(apiUrl('/placement/attempts/:id'), ({ params }) => {
      fetched.push(String(params.id));
      // Como el back: un id que no es uuid no pasa la validación.
      if (!UUID.test(String(params.id))) return error(400, 'VALIDATION_ERROR');
      if (fetchFailsFrom !== undefined && fetched.length >= fetchFailsFrom) {
        return error(500, 'INTERNAL_ERROR');
      }
      if (!attempt || params.id !== PLACEMENT_ATTEMPT_ID) {
        return error(404, 'PLACEMENT_ATTEMPT_NOT_FOUND');
      }
      return HttpResponse.json(toDto(attempt));
    }),
    http.post(apiUrl('/placement/attempts/:id/answers'), async ({ request }) => {
      const body = (await request.json()) as PlacementAnswerDto;
      if (unavailable === 'answer') return error(503, 'PLACEMENT_UNAVAILABLE');
      if (attempt && expiresOn === 'answer') attempt.abandoned = true;
      // Un intento que ya no está abierto (terminado o abandonado) también da 404.
      if (!attempt || attempt.result || attempt.abandoned) {
        return error(404, 'PLACEMENT_ATTEMPT_NOT_FOUND');
      }
      if (!attempt.items.some((item) => item.id === body.itemId)) {
        return error(400, 'PLACEMENT_ITEM_NOT_IN_STAGE');
      }
      if (attempt.answered.includes(body.itemId)) return error(409, 'PLACEMENT_ALREADY_ANSWERED');
      answers.push(body);
      attempt.answered.push(body.itemId);
      if (attempt.stage === 1 && attempt.answered.length === attempt.items.length) {
        attempt = { ...attempt, stage: 2, items: stage2Items(), answered: [] };
        return HttpResponse.json<PlacementStageResultDto>({
          stage: 2,
          items: attempt.items,
          answeredCount: answeredCount(attempt),
          totalItems: TOTAL,
          readyToFinish: false,
        });
      }
      return new HttpResponse(null, { status: 204 });
    }),
    http.post(apiUrl('/placement/attempts/:id/finish'), () => {
      finishes += 1;
      if (attempt && !attempt.result && expiresOn === 'finish') attempt.abandoned = true;
      // Sobre uno abandonado, el mismo 404 que al responder (no un 409).
      if (!attempt || attempt.abandoned) return error(404, 'PLACEMENT_ATTEMPT_NOT_FOUND');
      // Idempotente: sobre uno terminado devuelve el mismo resultado.
      if (attempt.result) return HttpResponse.json(attempt.result);
      if (!readyToFinish(attempt) || finishes <= finishFailures) {
        return error(409, 'PLACEMENT_INCOMPLETE', {
          answered: answeredCount(attempt),
          total: TOTAL,
        });
      }
      attempt.result = makeResult(attempt.listening);
      // `finish` devuelve el resultado, no el intento.
      return HttpResponse.json<PlacementResultDto>(attempt.result);
    }),
    http.post(apiUrl('/placement/attempts/:id/apply'), async ({ request }) => {
      const body = (await request.json()) as ApplyPlacementDto;
      applies.push(body);
      if (!attempt) return error(404, 'PLACEMENT_ATTEMPT_NOT_FOUND');
      if (!attempt.result) return error(409, 'PLACEMENT_INCOMPLETE');
      if (alreadyApplied || attempt.applied) return error(409, 'PLACEMENT_ALREADY_APPLIED');
      attempt.applied = body.accept ? 'accepted' : 'declined';
      const updated: MeDto = body.accept
        ? { ...me, cefrLevel: attempt.result.level, levelChosen: true, levelSource: 'placement' }
        : { ...me, levelChosen: true };
      return HttpResponse.json(updated);
    }),
  ];

  return {
    handlers,
    starts,
    answers,
    applies,
    fetched,
    get finishes() {
      return finishes;
    },
  };
}
