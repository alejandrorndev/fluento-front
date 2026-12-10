import { HttpResponse } from 'msw';
import type { TopicDto, WordDto, WordsPageDto } from '@/features/vocabulary/api';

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

const handWords: WordDto[] = [
  {
    id: 'w-postpone',
    term: 'postpone',
    meaningEs: 'posponer',
    exampleEn: 'We had to postpone the meeting until Friday.',
    partOfSpeech: 'verb',
    cefrLevel: 'B1',
    topic: ref(meetings),
  },
  {
    id: 'w-agenda',
    term: 'agenda',
    meaningEs: 'orden del día',
    exampleEn: "Let's look at the agenda for today.",
    partOfSpeech: 'noun',
    cefrLevel: 'A2',
    topic: ref(meetings),
  },
  {
    id: 'w-briefly',
    term: 'briefly',
    meaningEs: 'brevemente',
    exampleEn: 'She briefly explained the new plan.',
    partOfSpeech: 'adverb',
    cefrLevel: 'B2',
    topic: ref(meetings),
  },
  {
    id: 'w-wake-up',
    term: 'wake up',
    meaningEs: 'despertarse',
    exampleEn: 'I wake up at six every morning.',
    partOfSpeech: 'phrase',
    cefrLevel: 'A2',
    topic: ref(dailyRoutine),
  },
  {
    id: 'w-luggage',
    term: 'luggage',
    meaningEs: 'equipaje',
    exampleEn: 'My luggage was lost at the airport.',
    partOfSpeech: 'noun',
    cefrLevel: 'B1',
    topic: ref(travel),
  },
  {
    id: 'w-punctual',
    term: 'punctual',
    meaningEs: 'puntual',
    exampleEn: 'He is always punctual for work.',
    partOfSpeech: 'adjective',
    cefrLevel: 'B1',
    topic: ref(dailyRoutine),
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
  };
});

/** 26 palabras ordenadas por término, como las devuelve el back. */
export const fixtureWords: WordDto[] = [...handWords, ...fillerWords].sort((a, b) =>
  a.term.localeCompare(b.term),
);

export const fixtureTopics: TopicDto[] = [dailyRoutine, travel, meetings].map((t) => ({
  ...t,
  totalWords: fixtureWords.filter((word) => word.topic.id === t.id).length,
}));

/**
 * Imitación de `GET /words`: filtra por `topicId` y `cefrLevel` y pagina.
 * Las pruebas pueden envolverla para inspeccionar la petición.
 */
export function wordsResolver({ request }: { request: Request }) {
  const params = new URL(request.url).searchParams;
  const topicId = params.get('topicId');
  const cefrLevel = params.get('cefrLevel');
  const page = Number(params.get('page') ?? 1);
  const pageSize = Number(params.get('pageSize') ?? 20);

  if (topicId && !fixtureTopics.some((t) => t.id === topicId)) {
    return HttpResponse.json(
      { statusCode: 404, code: 'TOPIC_NOT_FOUND', message: 'El tema no existe.' },
      { status: 404 },
    );
  }

  const filtered = fixtureWords.filter(
    (word) =>
      (!topicId || word.topic.id === topicId) && (!cefrLevel || word.cefrLevel === cefrLevel),
  );
  const body: WordsPageDto = {
    items: filtered.slice((page - 1) * pageSize, page * pageSize),
    total: filtered.length,
    page,
    pageSize,
  };
  return HttpResponse.json(body);
}

export const topicsResolver = () => HttpResponse.json(fixtureTopics);
