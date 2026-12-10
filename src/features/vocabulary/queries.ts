import { keepPreviousData, useQuery } from '@tanstack/react-query';
import type { ApiError } from '@/shared/api/api-error';
import { fetchTopics, fetchWords, type TopicDto, type WordsPageDto, type WordsQuery } from './api';

export const topicsQueryKey = ['topics'] as const;
/** Prefijo de todas las páginas de palabras, para invalidarlas juntas. */
export const wordsQueryPrefix = ['words'] as const;
export const wordsQueryKey = (query: WordsQuery) => [...wordsQueryPrefix, query] as const;

export function useTopics() {
  return useQuery<TopicDto[], ApiError>({
    queryKey: topicsQueryKey,
    queryFn: fetchTopics,
    // El catálogo de temas casi no cambia durante el uso.
    staleTime: 5 * 60 * 1000,
  });
}

/**
 * Página de palabras con los filtros dados.
 * Al cambiar de página o de filtro se sigue mostrando la lista anterior mientras llega la nueva.
 */
export function useWords(query: WordsQuery, { enabled = true }: { enabled?: boolean } = {}) {
  return useQuery<WordsPageDto, ApiError>({
    queryKey: wordsQueryKey(query),
    queryFn: () => fetchWords(query),
    placeholderData: keepPreviousData,
    enabled,
  });
}
