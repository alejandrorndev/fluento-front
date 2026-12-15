import { LevelProgress } from '@/features/gamification/LevelProgress';
import type { MeStatsDto } from '@/features/gamification/api';
import { Card } from '@/shared/ui/Card';

const days = (count: number) => (count === 1 ? '1 día' : `${count} días`);

function streakNote({ currentStreak, longestStreak }: MeStatsDto): string {
  if (currentStreak === 0) {
    return longestStreak > 0
      ? `Tu récord: ${days(longestStreak)}. ¡Estudia hoy para empezar otra!`
      : 'Estudia hoy para empezar tu racha.';
  }
  if (currentStreak >= longestStreak) return '¡Es tu récord!';
  return `Tu récord: ${days(longestStreak)}`;
}

/**
 * Racha (con el récord), puntos y barra de nivel. Son tres tarjetas sueltas que reparte la
 * cuadrícula del panel: en dos columnas, la del nivel ocupa ambas.
 */
export function GameCards({ stats }: { stats: MeStatsDto }) {
  const noStreak = stats.currentStreak === 0;
  return (
    <>
      <Card className="flex items-center gap-4 border-error/40 bg-error/10">
        <span
          aria-hidden="true"
          className={`text-5xl ${noStreak ? 'opacity-40 grayscale' : 'motion-safe:animate-pop'}`}
        >
          🔥
        </span>
        <section aria-label="Racha" className="flex flex-col gap-0.5">
          <p className="text-sm font-bold text-muted">Racha</p>
          <p className="text-2xl font-extrabold">{days(stats.currentStreak)}</p>
          <p className="text-sm font-semibold text-muted">{streakNote(stats)}</p>
        </section>
      </Card>
      <Card className="flex items-center gap-4 border-gold-fill/60 bg-gold-fill/15">
        <span aria-hidden="true" className="text-5xl">
          ⭐
        </span>
        <section aria-label="Puntos" className="flex flex-col gap-0.5">
          <p className="text-sm font-bold text-muted">Puntos</p>
          <p className="text-2xl font-extrabold">{stats.totalPoints}</p>
          <p className="text-sm font-semibold text-muted">Nivel {stats.gameLevel}</p>
        </section>
      </Card>
      <Card className="@xl:col-span-2">
        <LevelProgress stats={stats} />
      </Card>
    </>
  );
}
