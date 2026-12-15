import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query';
import { useAchievementsReceived } from '@/features/achievements/queries';
import { invalidateDashboard } from '@/features/dashboard/queries';
import type { ApiError } from '@/shared/api/api-error';
import {
  createMyWord,
  deleteMyWord,
  fetchMyWords,
  fetchTopics,
  fetchWords,
  updateMyWord,
  type CreateMyWordBody,
  type CreatedMyWordDto,
  type TopicDto,
  type UpdateMyWordBody,
  type WordDto,
  type WordsPageDto,
  type WordsQuery,
} from './api';

export const topicsQueryKey = ['topics'] as const;
/** Prefijo de todas las páginas de palabras, para invalidarlas juntas. */
export const wordsQueryPrefix = ['words'] as const;
export const wordsQueryKey = (query: WordsQuery, mine = false) =>
  [...wordsQueryPrefix, { ...query, mine }] as const;

export function useTopics() {
  return useQuery<TopicDto[], ApiError>({
    queryKey: topicsQueryKey,
    queryFn: fetchTopics,
    // El catálogo de temas casi no cambia durante el uso.
    staleTime: 5 * 60 * 1000,
  });
}

/**
 * Página de palabras con los filtros dados. Con `mine`, solo las propias (`GET /my-words`, que no
 * filtra por tema). Al cambiar de página o de filtro se sigue mostrando la lista anterior mientras
 * llega la nueva.
 */
export function useWords(
  query: WordsQuery,
  { enabled = true, mine = false }: { enabled?: boolean; mine?: boolean } = {},
) {
  return useQuery<WordsPageDto, ApiError>({
    queryKey: wordsQueryKey(query, mine),
    queryFn: () =>
      mine
        ? fetchMyWords({
            cefrLevel: query.cefrLevel,
            box: query.box,
            page: query.page,
            pageSize: query.pageSize,
          })
        : fetchWords(query),
    placeholderData: keepPreviousData,
    enabled,
  });
}

/**
 * Una palabra propia cambia la lista, los temas (el de "Mis palabras" aparece o desaparece)
 * y los totales del panel.
 */
function invalidateAfterMyWordChange(queryClient: QueryClient) {
  void queryClient.invalidateQueries({ queryKey: wordsQueryPrefix });
  void queryClient.invalidateQueries({ queryKey: topicsQueryKey });
  void invalidateDashboard(queryClient);
}

/** Crear una palabra propia puede desbloquear logros ("Mi diccionario"): se avisan con un toast. */
export function useCreateMyWord() {
  const queryClient = useQueryClient();
  const achievementsReceived = useAchievementsReceived();
  return useMutation<CreatedMyWordDto, ApiError, CreateMyWordBody>({
    mutationFn: createMyWord,
    onSuccess: (created) => {
      invalidateAfterMyWordChange(queryClient);
      achievementsReceived(created.newAchievements ?? []);
    },
  });
}

/** En editar y borrar, si la palabra ya no existe (`404`) la lista estaba vieja: también se refresca. */
export function useUpdateMyWord() {
  const queryClient = useQueryClient();
  return useMutation<WordDto, ApiError, { id: string; body: UpdateMyWordBody }>({
    mutationFn: ({ id, body }) => updateMyWord(id, body),
    onSuccess: () => invalidateAfterMyWordChange(queryClient),
    onError: (error) => {
      if (error.statusCode === 404) invalidateAfterMyWordChange(queryClient);
    },
  });
}

export function useDeleteMyWord() {
  const queryClient = useQueryClient();
  return useMutation<void, ApiError, string>({
    mutationFn: deleteMyWord,
    onSuccess: () => invalidateAfterMyWordChange(queryClient),
    onError: (error) => {
      if (error.statusCode === 404) invalidateAfterMyWordChange(queryClient);
    },
  });
}
