import { apiClient, request } from '@/shared/api/client';
import type { components, paths } from '@/shared/api/schema';

/* Único punto de acceso a `/topics`, `/words` y `/my-words`, con los tipos generados por `pnpm gen:api`. */

type Schemas = components['schemas'];

export type TopicDto = Schemas['TopicDto'];
export type TopicCategory = TopicDto['category'];
/** Palabra con su estado frente al nivel de inglés del usuario (`levelState`). */
export type WordDto = Schemas['WordDto'];
export type WordProgressDto = Schemas['WordProgressDto'];
export type CefrLevel = Schemas['WordDto']['cefrLevel'];
export type PartOfSpeech = WordDto['partOfSpeech'];
export type WordsPageDto = Schemas['WordPageDto'];
export type WordsQuery = NonNullable<paths['/api/v1/words']['get']['parameters']['query']>;
/** Alcance de `GET /words`: hasta mi nivel de inglés, todas o las empezadas que quedaron en pausa. */
export type WordScope = NonNullable<WordsQuery['scope']>;
/** `GET /my-words`: los mismos filtros que `/words`, salvo el tema. */
export type MyWordsQuery = NonNullable<paths['/api/v1/my-words']['get']['parameters']['query']>;
/** Filtro por caja: `1`–`5`, o `new` para las palabras sin empezar. */
export type BoxFilter = NonNullable<WordsQuery['box']>;
export type CreateMyWordBody = Schemas['CreateMyWordDto'];
/** `POST /my-words`: la palabra creada y los logros que ganó (corte 9). */
export type CreatedMyWordDto = Schemas['CreatedMyWordDto'];
/** Solo cambian los campos enviados; `null` en un ejemplo lo borra. */
export type UpdateMyWordBody = Schemas['UpdateMyWordDto'];

/** Slug del tema especial con las palabras propias del usuario (solo aparece si tiene alguna). */
export const MY_WORDS_TOPIC_SLUG = 'my-words';

/** Códigos de error de las palabras propias que la interfaz trata aparte. */
export const MyWordsErrorCode = {
  ValidationError: 'VALIDATION_ERROR',
  AlreadyExists: 'WORD_ALREADY_EXISTS',
  InUse: 'WORD_IN_USE',
  LimitReached: 'MY_WORDS_LIMIT_REACHED',
  NotFound: 'WORD_NOT_FOUND',
} as const;

export function fetchTopics(): Promise<TopicDto[]> {
  return request(() => apiClient.GET('/api/v1/topics'));
}

export function fetchWords(query: WordsQuery): Promise<WordsPageDto> {
  return request(() => apiClient.GET('/api/v1/words', { params: { query } }));
}

export function fetchMyWords(query: MyWordsQuery): Promise<WordsPageDto> {
  return request(() => apiClient.GET('/api/v1/my-words', { params: { query } }));
}

export function createMyWord(body: CreateMyWordBody): Promise<CreatedMyWordDto> {
  return request(() => apiClient.POST('/api/v1/my-words', { body }));
}

export function updateMyWord(id: string, body: UpdateMyWordBody): Promise<WordDto> {
  return request(() =>
    apiClient.PATCH('/api/v1/my-words/{id}', { params: { path: { id } }, body }),
  );
}

/** Responde `204` sin cuerpo: como `request` exige datos, el éxito se marca aquí. */
export async function deleteMyWord(id: string): Promise<void> {
  await request(async () => {
    const result = await apiClient.DELETE('/api/v1/my-words/{id}', {
      params: { path: { id } },
    });
    return result.response.ok ? { response: result.response, data: true } : result;
  });
}
