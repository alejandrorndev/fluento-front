import { useMutation, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { setSessionUser } from '@/features/auth/session';
import type { DashboardDto } from '@/features/dashboard/api';
import { dashboardQueryKey, invalidateDashboard } from '@/features/dashboard/queries';
import { dialoguesQueryKey } from '@/features/dialogues/queries';
import { grammarLessonsQueryKey } from '@/features/grammar/queries';
import { storiesQueryKey } from '@/features/stories/queries';
import { survivalStatusQueryKey } from '@/features/survival/queries';
import { topicsQueryKey, wordsQueryPrefix } from '@/features/vocabulary/queries';
import type { ApiError } from '@/shared/api/api-error';
import { dismissLevelUp, updateLevel, type ChoosableLevel, type MeDto } from './api';

/**
 * Todo lo que depende del nivel de inglés: listas y detalles (su `levelState` cambia), el estado
 * de Supervivencia, los temas y las palabras.
 */
const LEVEL_DEPENDENT_KEYS = [
  dialoguesQueryKey,
  ['dialogue'],
  storiesQueryKey,
  ['story'],
  grammarLessonsQueryKey,
  ['grammar-lesson'],
  survivalStatusQueryKey,
  topicsQueryKey,
  wordsQueryPrefix,
] as const;

/** Aplica un `MeDto` nuevo: sesión (`me`) y panel al momento, y vuelve a pedir lo que depende del nivel. */
export function applyNewLevel(queryClient: QueryClient, me: MeDto) {
  // La respuesta del PATCH ya es el `me` actualizado: se guarda tal cual, sin volver a pedirlo.
  setSessionUser(queryClient, me);
  queryClient.setQueryData<DashboardDto>(dashboardQueryKey, (dashboard) =>
    dashboard ? { ...dashboard, user: { ...dashboard.user, ...me } } : dashboard,
  );
  void invalidateDashboard(queryClient);
  for (const queryKey of LEVEL_DEPENDENT_KEYS) {
    void queryClient.invalidateQueries({ queryKey });
  }
}

/**
 * Guarda el nivel. La sesión y el panel se actualizan al momento con la respuesta (la bienvenida
 * desaparece sin esperar) y luego se vuelve a pedir todo lo que depende del nivel.
 */
export function useUpdateLevel() {
  const queryClient = useQueryClient();
  return useMutation<MeDto, ApiError, ChoosableLevel>({
    mutationFn: updateLevel,
    onSuccess: (me) => applyNewLevel(queryClient, me),
  });
}

/** "Ahora no" a la propuesta de subir de nivel: el panel deja de mostrarla. */
export function useDismissLevelUp() {
  const queryClient = useQueryClient();
  return useMutation<void, ApiError, void>({
    mutationFn: dismissLevelUp,
    onSuccess: () => invalidateDashboard(queryClient),
  });
}
