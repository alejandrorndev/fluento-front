import { LevelProgress } from '@/features/gamification/LevelProgress';
import type { MeStatsDto } from '@/features/gamification/api';
import { Card } from '@/shared/ui/Card';
import { Skeleton } from '@/shared/ui/Skeleton';
import type { SessionSummaryDto } from './api';

const days = (count: number) => (count === 1 ? 'día seguido' : 'días seguidos');

/** Tarjeta destacada al subir de nivel. */
export function LevelUpCard({ level }: { level: number }) {
  return (
    <Card className="flex flex-col items-center gap-2 border-4 border-primary/60 bg-primary/10 text-center motion-safe:animate-level-up">
      <span aria-hidden="true" className="text-6xl motion-safe:animate-float-up">
        🏆
      </span>
      <h2 className="text-2xl font-extrabold text-primary">¡Subiste al nivel {level}!</h2>
      <p className="font-semibold text-muted">Cada sesión te acerca al siguiente.</p>
    </Card>
  );
}

/** Bono de la primera sesión del día, aparte de los puntos de las respuestas. */
export function DailyBonus({ bonus }: { bonus: number }) {
  return (
    <p className="flex flex-wrap items-center justify-center gap-2 rounded-3xl border-2 border-streak/40 bg-streak/10 px-4 py-3 text-center font-bold motion-safe:animate-float-up">
      <span aria-hidden="true">🎁</span>
      <span className="rounded-full bg-streak px-3 py-0.5 font-extrabold text-on-primary shadow-[0_3px_0_0_rgb(0_0_0/0.2)]">
        +{bonus} <span aria-hidden="true">⭐</span>
        <span className="sr-only">puntos</span>
      </span>
      primera sesión del día
    </p>
  );
}

type StreakCardProps = {
  summary: Pick<SessionSummaryDto, 'streakBefore' | 'streakAfter' | 'isNewStreakRecord'>;
};

function streakMessage({
  streakBefore,
  streakAfter,
  isNewStreakRecord,
}: StreakCardProps['summary']) {
  if (streakAfter <= streakBefore) return 'Ya estudiaste hoy: tu racha está a salvo.';
  if (streakAfter === 1) {
    // Récord con 1 día: nunca había tenido racha.
    return isNewStreakRecord
      ? '¡Empezaste tu primera racha! Vuelve mañana para mantenerla.'
      : '¡Empezaste una racha nueva! Vuelve mañana para mantenerla.';
  }
  if (isNewStreakRecord) return '¡Nuevo récord de racha!';
  return '¡Tu racha sigue creciendo! Vuelve mañana.';
}

/** Racha diaria tras la sesión; se anima si subió y celebra el récord que da el servidor. */
export function StreakCard({ summary }: StreakCardProps) {
  const { streakBefore, streakAfter, isNewStreakRecord } = summary;
  const rose = streakAfter > streakBefore;
  const message = streakMessage(summary);
  const record = rose && isNewStreakRecord && streakAfter > 1;
  const special = rose && (streakAfter === 1 || record);

  return (
    <Card
      className={`flex items-center gap-4 ${
        record ? 'border-4 border-error/60' : 'border-error/40'
      } bg-error/10 ${rose ? 'motion-safe:animate-pop' : ''}`}
    >
      <span aria-hidden="true" className={`text-5xl ${rose ? 'motion-safe:animate-float-up' : ''}`}>
        {record ? '🏅' : '🔥'}
      </span>
      <div className="flex flex-col gap-1">
        <p className="text-2xl font-extrabold">
          {streakAfter} {days(streakAfter)}
        </p>
        <p className={special ? 'font-extrabold text-error' : 'font-semibold text-muted'}>
          {message}
        </p>
      </div>
    </Card>
  );
}

/**
 * Barra de nivel con los totales de `me/stats`. Tras completar, la consulta se invalida:
 * mientras se vuelve a pedir se muestra un esqueleto para no enseñar los puntos de antes del bono.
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
