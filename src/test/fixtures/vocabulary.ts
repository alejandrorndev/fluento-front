import { HttpResponse } from 'msw';
import type {
  BoxFilter,
  CefrLevel,
  TopicDto,
  WordDto,
  WordProgressDto,
  WordsPageDto,
} from '@/features/vocabulary/api';
import type { LevelState } from '@/shared/level';

const topic = (id: string, slug: string, name: string, category: TopicDto['category']) => ({
  id,
  slug,
  name,
  category,
});

const dailyRoutine = topic(
  '11111111-1111-4111-8111-111111111111',
  'daily-routine',
  'Rutina diaria',
  'general',
);
const travel = topic('22222222-2222-4222-8222-222222222222', 'travel', 'Viajes', 'general');
const meetings = topic('33333333-3333-4333-8333-333333333333', 'meetings', 'Reuniones', 'work');

const ref = ({ id, slug, name }: typeof dailyRoutine) => ({ id, slug, name });

const progress = (box: number, nextReviewOn: string): WordProgressDto => ({
  box,
  nextReviewOn,
  correctCount: box - 1,
  wrongCount: 1,
});

const handWords: WordDto[] = [
  {
    id: 'w-postpone',
    term: 'postpone',
    meaningEs: 'posponer',
    exampleEn: 'We had to postpone the meeting until Friday.',
    partOfSpeech: 'verb',
    cefrLevel: 'B1',
    topic: ref(meetings),
    exampleEs: null,
    levelState: 'available',
    isMine: false,
    progress: progress(2, '2026-12-12'),
  },
  {
    id: 'w-agenda',
    term: 'agenda',
    meaningEs: 'orden del día',
    exampleEn: "Let's look at the agenda for today.",
    partOfSpeech: 'noun',
    cefrLevel: 'A2',
    topic: ref(meetings),
    exampleEs: null,
    levelState: 'available',
    isMine: false,
    progress: progress(5, '2027-01-09'),
  },
  {
    id: 'w-briefly',
    term: 'briefly',
    meaningEs: 'brevemente',
    exampleEn: 'She briefly explained the new plan.',
    partOfSpeech: 'adverb',
    cefrLevel: 'B2',
    topic: ref(meetings),
    exampleEs: null,
    levelState: 'available',
    isMine: false,
    progress: null,
  },
  {
    id: 'w-wake-up',
    term: 'wake up',
    meaningEs: 'despertarse',
    exampleEn: 'I wake up at six every morning.',
    partOfSpeech: 'phrase',
    cefrLevel: 'A2',
    topic: ref(dailyRoutine),
    exampleEs: null,
    levelState: 'available',
    isMine: false,
    progress: progress(1, '2026-12-15'),
  },
  {
    id: 'w-luggage',
    term: 'luggage',
    meaningEs: 'equipaje',
    exampleEn: 'My luggage was lost at the airport.',
    partOfSpeech: 'noun',
    cefrLevel: 'B1',
    topic: ref(travel),
    exampleEs: null,
    levelState: 'available',
    isMine: false,
    progress: progress(2, '2026-12-10'),
  },
  {
    id: 'w-punctual',
    term: 'punctual',
    meaningEs: 'puntual',
    exampleEn: 'He is always punctual for work.',
    partOfSpeech: 'adjective',
    cefrLevel: 'B1',
    topic: ref(dailyRoutine),
    exampleEs: null,
    levelState: 'available',
    isMine: false,
    progress: null,
  },
];

/** Relleno para tener más de una página: 20 palabras B1 de "Rutina diaria". */
const fillerWords: WordDto[] = Array.from({ length: 20 }, (_, index) => {
  const n = String(index + 1).padStart(2, '0');
  return {
    id: `w-filler-${n}`,
    term: `routine word ${n}`,
    meaningEs: `palabra de rutina ${n}`,
    exampleEn: `This is routine word ${n}.`,
    partOfSpeech: 'noun',
    cefrLevel: 'B1',
    topic: ref(dailyRoutine),
    exampleEs: null,
    levelState: 'available',
    isMine: false,
    progress: null,
  };
});

/**
 * 26 palabras ordenadas por término, como las devuelve el back. Empezadas: postpone (caja 2),
 * agenda (dominada), wake up (caja 1) y luggage (caja 2, toca hoy); el resto, nuevas.
 */
export const fixtureWords: WordDto[] = [...handWords, ...fillerWords].sort((a, b) =>
  a.term.localeCompare(b.term),
);

export const fixtureTopics: TopicDto[] = [dailyRoutine, travel, meetings].map((t) => ({
  ...t,
  totalWords: fixtureWords.filter((word) => word.topic.id === t.id).length,
  startedWords: fixtureWords.filter((word) => word.topic.id === t.id && word.progress).length,
}));

const LEVEL_ORDER: CefrLevel[] = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];

/** Estado de una palabra frente al nivel de inglés del usuario; las propias siempre están disponibles. */
export function wordLevelState(word: WordDto, userLevel: CefrLevel): LevelState {
  if (word.isMine) return 'available';
  const gap = LEVEL_ORDER.indexOf(word.cefrLevel) - LEVEL_ORDER.indexOf(userLevel);
  return gap <= 0 ? 'available' : gap === 1 ? 'challenge' : 'locked';
}

const matchesScope = (word: WordDto, scope: string | null, userLevel: CefrLevel) => {
  const state = wordLevelState(word, userLevel);
  if (scope === 'mine') return state === 'available';
  // En pausa: empezadas 2 o más niveles por encima (las del nivel siguiente siguen en repaso); las
  // propias nunca se pausan.
  if (scope === 'paused') return state === 'locked' && word.progress !== null;
  return true;
};

const BOX_FILTERS: BoxFilter[] = ['new', '1', '2', '3', '4', '5'];

const matchesBox = (word: WordDto, box: string | null) =>
  !box || (box === 'new' ? word.progress === null : word.progress?.box === Number(box));

/**
 * Imitación de `GET /words` sobre las palabras y temas dados: filtra por `scope` (`mine`, `all` o
 * `paused`; sin él, todas, como el back), `topicId`, `cefrLevel` y `box` (`1`–`5` o `new`), añade
 * `levelState` según `userLevel` y pagina. También sirve para `GET /my-words` (sin tema).
 *
 * `userLevel` es B2 por defecto: todas las palabras de prueba (A2–B2) quedan "hasta mi nivel".
 * Con A2, las B1 son reto (postpone y luggage, empezadas, siguen en repaso) y las B2 están
 * bloqueadas. Con A1, las B1 empezadas quedan en pausa.
 */
export function createWordsResolver(
  getWords: () => WordDto[] = () => fixtureWords,
  getTopics: () => TopicDto[] = () => fixtureTopics,
  { userLevel = 'B2' }: { userLevel?: CefrLevel } = {},
) {
  return ({ request }: { request: Request }) => {
    const params = new URL(request.url).searchParams;
    const topicId = params.get('topicId');
    const cefrLevel = params.get('cefrLevel');
    const box = params.get('box');
    const scope = params.get('scope');
    const page = Number(params.get('page') ?? 1);
    const pageSize = Number(params.get('pageSize') ?? 20);

    if (box !== null && !(BOX_FILTERS as string[]).includes(box)) {
      return HttpResponse.json(
        {
          statusCode: 400,
          code: 'VALIDATION_ERROR',
          message: 'Los datos enviados no son válidos.',
        },
        { status: 400 },
      );
    }
    if (topicId && !getTopics().some((t) => t.id === topicId)) {
      return HttpResponse.json(
        { statusCode: 404, code: 'TOPIC_NOT_FOUND', message: 'El tema no existe.' },
        { status: 404 },
      );
    }

    const filtered = getWords().filter(
      (word) =>
        (!topicId || word.topic.id === topicId) &&
        (!cefrLevel || word.cefrLevel === cefrLevel) &&
        matchesBox(word, box) &&
        matchesScope(word, scope, userLevel),
    );
    const body: WordsPageDto = {
      items: filtered
        .slice((page - 1) * pageSize, page * pageSize)
        .map((word) => ({ ...word, levelState: wordLevelState(word, userLevel) })),
      total: filtered.length,
      page,
      pageSize,
    };
    return HttpResponse.json(body);
  };
}

/** `GET /words` con las palabras de prueba. Las pruebas pueden envolverla para inspeccionar la petición. */
export const wordsResolver = createWordsResolver();

export const topicsResolver = () => HttpResponse.json(fixtureTopics);
