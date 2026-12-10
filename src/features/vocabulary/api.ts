import { apiClient, request } from '@/shared/api/client';
import type { components, paths } from '@/shared/api/schema';

/* Único punto de acceso a `/topics` y `/words`, con los tipos generados por `pnpm gen:api`. */

type Schemas = components['schemas'];

export type TopicDto = Schemas['TopicDto'];
export type TopicCategory = TopicDto['category'];
export type WordDto = Schemas['WordDto'];
export type WordProgressDto = Schemas['WordProgressDto'];
export type CefrLevel = WordDto['cefrLevel'];
export type PartOfSpeech = WordDto['partOfSpeech'];
export type WordsPageDto = Schemas['WordPageDto'];
export type WordsQuery = NonNullable<paths['/api/v1/words']['get']['parameters']['query']>;
/** Filtro por caja: `1`–`5`, o `new` para las palabras sin empezar. */
export type BoxFilter = NonNullable<WordsQuery['box']>;

export function fetchTopics(): Promise<TopicDto[]> {
  return request(() => apiClient.GET('/api/v1/topics'));
}

export function fetchWords(query: WordsQuery): Promise<WordsPageDto> {
  return request(() => apiClient.GET('/api/v1/words', { params: { query } }));
}
