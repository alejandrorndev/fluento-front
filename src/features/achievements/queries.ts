import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';
import { invalidateDashboard } from '@/features/dashboard/queries';
import type { ApiError } from '@/shared/api/api-error';
import { useToast } from '@/shared/ui/toast/toast-context';
import { fetchAchievements, type AchievementDto, type AchievementsDto } from './api';

export const achievementsQueryKey = ['achievements'] as const;

/** Catálogo con lo desbloqueado y el avance. El back evalúa antes de responder (retroactivos). */
export function useAchievements() {
  return useQuery<AchievementsDto, ApiError>({
    queryKey: achievementsQueryKey,
    queryFn: fetchAchievements,
  });
}

/**
 * Lo que hace la app al recibir `newAchievements` de cualquier acción: un aviso por logro y poner
 * al día la lista de logros y el panel (que muestra "n/total logros"). Sin logros, nada.
 */
export function useAchievementsReceived() {
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  return useCallback(
    (achievements: AchievementDto[]) => {
      if (achievements.length === 0) return;
      achievements.forEach((achievement) =>
        showToast({
          tone: 'achievement',
          icon: achievement.icon,
          title: '¡Logro desbloqueado!',
          message: achievement.name,
        }),
      );
      void queryClient.invalidateQueries({ queryKey: achievementsQueryKey });
      void invalidateDashboard(queryClient);
    },
    [queryClient, showToast],
  );
}
