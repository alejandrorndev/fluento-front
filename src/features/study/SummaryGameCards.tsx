import { LevelProgress } from '@/features/gamification/LevelProgress';
import type { MeStatsDto } from '@/features/gamification/api';
import { Card } from '@/shared/ui/Card';
import { Skeleton } from '@/shared/ui/Skeleton';

const days = (count: number) => (count === 1 ? 'día seguido' : 'días seguidos');

/** Tarjeta destacada al subir de nivel. */
export function LevelUpCard({ level }: { level: number }) {
  return (
    <Card className="relative flex flex-col items-center gap-2 overflow-hidden border-4 border-gold-fill bg-gold-fill/10 pt-8 text-center motion-safe:animate-level-up">
      <div aria-hidden="true" className="absolute inset-x-0 top-0 h-2 bg-brand-warm" />
      <span aria-hidden="true" className="text-6xl motion-safe:animate-float-up">
        🏆
      </span>
      <h2 className="text-2xl font-extrabold text-brand-gradient">¡Subiste al nivel {level}!</h2>
      <p className="font-semibold text-muted">Cada sesión te acerca al siguiente.</p>
    </Card>
  );
}

/**
 * Racha diaria al terminar. Desde el corte 5.1 la racha (y el bono diario) se gana con la primera
 * respuesta del día, no al completar: aquí solo se recuerda cómo va, sin celebrarla otra vez.
 */
export function StreakCard({ streak }: { streak: number }) {
  return (
    <Card className="flex items-center gap-4 border-error/40 bg-error/10">
      <span aria-hidden="true" className="text-5xl">
        🔥
      </span>
      <div className="flex flex-col gap-1">
        <p className="text-2xl font-extrabold">
          {streak} {days(streak)}
        </p>
        <p className="font-semibold text-muted">
          {streak > 0
            ? 'Tu racha cuenta con tu primera respuesta de cada día. ¡Vuelve mañana!'
            : 'Responde un ejercicio cada día para empezar tu racha.'}
        </p>
      </div>
    </Card>
  );
}

/**
 * Barra de nivel con los totales de `me/stats`. Tras completar, la consulta se invalida:
 * mientras se vuelve a pedir se muestra un esqueleto para no enseñar totales viejos.
 */
export function SummaryLevelProgress({
  stats,
  loading,
}: {
  stats: MeStatsDto | undefined;
  loading: boolean;
}) {
  if (!stats && !loading) return null;
  return (
    <Card>
      {loading || !stats ? (
        <div aria-busy="true" className="flex flex-col gap-3">
          <span className="sr-only">Cargando tu nivel…</span>
          <Skeleton className="h-8 w-28" />
          <Skeleton className="h-5 w-full" />
          <Skeleton className="h-5 w-1/2" />
        </div>
      ) : (
        <LevelProgress stats={stats} />
      )}
    </Card>
  );
}
