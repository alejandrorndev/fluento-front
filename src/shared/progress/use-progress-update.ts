import { useQueryClient, type QueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';
import { useAchievementsReceived } from '@/features/achievements/queries';
import { invalidateDashboard } from '@/features/dashboard/queries';
import type { MeStatsDto } from '@/features/gamification/api';
import { invalidateStats, statsQueryKey } from '@/features/gamification/queries';
import { useSound } from '@/shared/sound';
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
 * - si la racha avanzó hoy, un aviso "🔥 ¡Racha de N días!" con el bono diario si lo hubo;
 * - sonido: `levelUp` si `gameLevel` subió respecto al nivel en caché (`/me/stats`), si no
 *   `achievement` si hubo logros nuevos (nunca los dos a la vez).
 *
 * El nivel anterior sale de `/me/stats` en caché, que se lee antes de invalidarla; al subir se
 * anota ahí el nivel nuevo para que una segunda respuesta, antes de que llegue el refetch, no
 * vuelva a sonar. Sin `/me/stats` en caché no se sabe si subió: no suena `levelUp`.
 *
 * Los logros salen SOLO de `progress.newAchievements`: si la respuesta también trae un
 * `newAchievements` de primer nivel, es el mismo; no lo avises dos veces.
 * Sin `progress` (respuesta vieja o `undefined`) solo invalida.
 */
export function useProgressUpdate() {
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const achievementsReceived = useAchievementsReceived();
  const play = useSound();
  return useCallback(
    (progress: ProgressUpdateDto | null | undefined) => {
      const leveledUp = progress ? markLevelUp(queryClient, progress.gameLevel) : false;
      void invalidateStats(queryClient);
      void invalidateDashboard(queryClient);
      if (!progress) return;
      if (progress.streakExtended) {
        showToast({ tone: 'info', icon: '🔥', ...streakToastText(progress) });
      }
      const newAchievements = progress.newAchievements ?? [];
      achievementsReceived(newAchievements);
      if (leveledUp) play('levelUp');
      else if (newAchievements.length > 0) play('achievement');
    },
    [queryClient, showToast, achievementsReceived, play],
  );
}

/**
 * `true` si `gameLevel` supera el nivel de `/me/stats` en caché; entonces lo anota en la caché
 * (el refetch trae luego el resto de los totales).
 */
function markLevelUp(queryClient: QueryClient, gameLevel: number): boolean {
  const stats = queryClient.getQueryData<MeStatsDto>(statsQueryKey);
  if (typeof stats?.gameLevel !== 'number' || gameLevel <= stats.gameLevel) return false;
  queryClient.setQueryData<MeStatsDto>(statsQueryKey, { ...stats, gameLevel });
  return true;
}
