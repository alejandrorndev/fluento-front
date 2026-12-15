import { useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';
import { useAchievementsReceived } from '@/features/achievements/queries';
import { invalidateDashboard } from '@/features/dashboard/queries';
import { invalidateStats } from '@/features/gamification/queries';
import { useToast } from '@/shared/ui/toast/toast-context';
import type { ProgressUpdateDto } from './api-types';

/** Texto del aviso de racha: "¡Racha de N días!" y, si lo hubo, el bono diario. */
export function streakToastText(progress: Pick<ProgressUpdateDto, 'currentStreak' | 'dailyBonus'>) {
  const days = progress.currentStreak;
  return {
    title: `¡Racha de ${days} ${days === 1 ? 'día' : 'días'}!`,
    message: progress.dailyBonus > 0 ? `+${progress.dailyBonus} bono diario` : undefined,
  };
}

/**
 * Lo que hace la app con el `progress` de cualquier respuesta puntuada o cierre (corte 5.1):
 * - pone al día los totales del encabezado (`/me/stats`) y el panel;
 * - avisa los logros nuevos (`useAchievementsReceived`: toast por logro y lista de logros al día);
 * - si la racha avanzó hoy, un aviso "🔥 ¡Racha de N días!" con el bono diario si lo hubo.
 *
 * Los logros salen SOLO de `progress.newAchievements`: si la respuesta también trae un
 * `newAchievements` de primer nivel, es el mismo; no lo avises dos veces.
 * Sin `progress` (respuesta vieja o `undefined`) solo invalida.
 */
export function useProgressUpdate() {
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const achievementsReceived = useAchievementsReceived();
  return useCallback(
    (progress: ProgressUpdateDto | null | undefined) => {
      void invalidateStats(queryClient);
      void invalidateDashboard(queryClient);
      if (!progress) return;
      if (progress.streakExtended) {
        showToast({ tone: 'info', icon: '🔥', ...streakToastText(progress) });
      }
      achievementsReceived(progress.newAchievements ?? []);
    },
    [queryClient, showToast, achievementsReceived],
  );
}
