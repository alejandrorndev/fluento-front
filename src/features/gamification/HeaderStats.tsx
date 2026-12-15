import { Skeleton } from '@/shared/ui/Skeleton';
import { useStats } from './queries';

const pill =
  'inline-flex min-h-9 items-center gap-1 rounded-full border-2 px-3 font-extrabold whitespace-nowrap';

/**
 * Racha y puntos del usuario, siempre visibles en la cabecera.
 * En pantallas pequeñas solo los números con sus íconos; desde `md` también el nivel.
 * Si fallan, no se muestran: la cabecera no es lugar para errores.
 */
export function HeaderStats() {
  const stats = useStats();

  if (stats.isPending) {
    return (
      <div className="flex items-center gap-2">
        <span className="sr-only">Cargando tus puntos…</span>
        <Skeleton className="h-9 w-14 rounded-full" />
        <Skeleton className="h-9 w-20 rounded-full" />
      </div>
    );
  }
  if (stats.error) return null;

  const { currentStreak, totalPoints, gameLevel } = stats.data;
  const noStreak = currentStreak === 0;

  return (
    <div role="group" aria-label="Tus estadísticas" className="flex items-center gap-2">
      <p
        className={`${pill} ${
          noStreak ? 'border-border bg-background text-muted' : 'border-error/40 bg-error/10'
        }`}
      >
        <span aria-hidden="true" className={noStreak ? 'opacity-40 grayscale' : ''}>
          🔥
        </span>
        <span className="sr-only">Racha: </span>
        {currentStreak}
        <span className="sr-only">{currentStreak === 1 ? ' día' : ' días'}</span>
      </p>
      <p className={`${pill} border-gold-fill/60 bg-gold-fill/15`}>
        <span aria-hidden="true">⭐</span>
        <span className="sr-only">Puntos: </span>
        {totalPoints}
        <span className="sr-only">, nivel {gameLevel}</span>
        <span
          aria-hidden="true"
          className="ml-1 hidden rounded-lg bg-primary px-1.5 text-xs text-on-primary md:inline"
        >
          Nv. {gameLevel}
        </span>
      </p>
    </div>
  );
}
