import { http, HttpResponse } from 'msw';
import type { AchievementDto } from '@/features/achievements/api';
import type {
  CreateMyWordBody,
  TopicDto,
  UpdateMyWordBody,
  WordDto,
} from '@/features/vocabulary/api';
import { apiUrl } from '@/test/server';
import { createWordsResolver, fixtureTopics, fixtureWords } from './vocabulary';

/* Imitación de `/my-words` (spec de la fase 2, corte 7) junto con `/words` y `/topics`. Solo para las pruebas. */

export const MY_WORDS_TOPIC = {
  id: '44444444-4444-4444-8444-444444444444',
  slug: 'my-words',
  name: 'Mis palabras',
  category: 'general',
} as const;

const topicRef = { id: MY_WORDS_TOPIC.id, slug: MY_WORDS_TOPIC.slug, name: MY_WORDS_TOPIC.name };

/** Una palabra propia sin empezar; se puede sobrescribir cualquier campo. */
export function ownWord(overrides: Partial<WordDto> & Pick<WordDto, 'id' | 'term'>): WordDto {
  return {
    meaningEs: 'significado',
    exampleEn: null,
    exampleEs: null,
    partOfSpeech: 'noun',
    cefrLevel: 'B1',
    levelState: 'available',
    topic: topicRef,
    isMine: true,
    progress: null,
    ...overrides,
  };
}

const errorBody = (statusCode: number, code: string, message: string) =>
  HttpResponse.json({ statusCode, code, message }, { status: statusCode });

type MyWordsApiOptions = {
  /** Palabras propias al empezar. */
  initial?: WordDto[];
  /** Ids de palabras en una sesión o partida abierta: borrarlas responde `409 WORD_IN_USE`. */
  inUseIds?: string[];
  /** Logros que desbloquea crear una palabra (`newAchievements`, corte 9). */
  newAchievements?: AchievementDto[];
};

/**
 * Imitación con estado: lista, crea, edita y borra palabras propias (con duplicados y palabras en
 * uso), y `/words` y `/topics` las incluyen (el tema "Mis palabras", primero y solo si hay alguna).
 */
export function createMyWordsApi({
  initial = [],
  inUseIds = [],
  newAchievements = [],
}: MyWordsApiOptions = {}) {
  let mine = [...initial];
  let nextId = 1;
  const creates: CreateMyWordBody[] = [];
  const updates: { id: string; body: UpdateMyWordBody }[] = [];
  const deletes: string[] = [];

  const allWords = () => [...fixtureWords, ...mine].sort((a, b) => a.term.localeCompare(b.term));
  const topics = (): TopicDto[] =>
    mine.length === 0
      ? fixtureTopics
      : [
          // Como en el back: "Mis palabras" va primero.
          {
            ...MY_WORDS_TOPIC,
            totalWords: mine.length,
            startedWords: mine.filter((word) => word.progress).length,
          },
          ...fixtureTopics,
        ];
  const isDuplicate = (term: string, exceptId?: string) =>
    mine.some((word) => word.id !== exceptId && word.term.toLowerCase() === term.toLowerCase());
  const duplicate = () =>
    errorBody(409, 'WORD_ALREADY_EXISTS', 'Ya tienes una palabra propia con ese término.');
  const notFound = () => errorBody(404, 'WORD_NOT_FOUND', 'La palabra no existe.');

  const handlers = [
    http.get(apiUrl('/topics'), () => HttpResponse.json(topics())),
    http.get(apiUrl('/words'), createWordsResolver(allWords, topics)),
    http.get(
      apiUrl('/my-words'),
      createWordsResolver(() => [...mine].sort((a, b) => a.term.localeCompare(b.term))),
    ),
    http.post(apiUrl('/my-words'), async ({ request }) => {
      const body = (await request.json()) as CreateMyWordBody;
      creates.push(body);
      if (isDuplicate(body.term)) return duplicate();
      const word = ownWord({
        id: `mine-${nextId++}`,
        term: body.term,
        meaningEs: body.meaningEs,
        partOfSpeech: body.partOfSpeech,
        cefrLevel: body.cefrLevel ?? 'B1',
        exampleEn: body.exampleEn ?? null,
        exampleEs: body.exampleEs ?? null,
      });
      mine = [...mine, word];
      return HttpResponse.json({ ...word, newAchievements }, { status: 201 });
    }),
    http.patch(apiUrl('/my-words/:id'), async ({ request, params }) => {
      const id = String(params.id);
      const body = (await request.json()) as UpdateMyWordBody;
      updates.push({ id, body });
      const current = mine.find((word) => word.id === id);
      if (!current) return notFound();
      if (body.term && isDuplicate(body.term, id)) return duplicate();
      const updated: WordDto = { ...current, ...body };
      mine = mine.map((word) => (word.id === id ? updated : word));
      return HttpResponse.json(updated);
    }),
    http.delete(apiUrl('/my-words/:id'), ({ params }) => {
      const id = String(params.id);
      deletes.push(id);
      if (!mine.some((word) => word.id === id)) return notFound();
      if (inUseIds.includes(id)) {
        return errorBody(
          409,
          'WORD_IN_USE',
          'Termina tu sesión o partida antes de borrar esta palabra.',
        );
      }
      mine = mine.filter((word) => word.id !== id);
      return new HttpResponse(null, { status: 204 });
    }),
  ];

  return {
    handlers,
    creates,
    updates,
    deletes,
    get words() {
      return mine;
    },
  };
}
