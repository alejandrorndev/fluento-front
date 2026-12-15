import { Card } from '@/shared/ui/Card';
import { ErrorState } from '@/shared/ui/ErrorState';
import { Skeleton } from '@/shared/ui/Skeleton';
import { AchievementCard } from './AchievementCard';
import type { AchievementsDto } from './api';
import { useAchievements } from './queries';

/** Cuadrícula: 2 columnas en el celular, 3 desde ~576 px de contenido y 4 desde ~768 px. */
const GRID = 'grid grid-cols-2 gap-3 sm:gap-4 @xl:grid-cols-3 @3xl:grid-cols-4';

/** `/achievements`: cuántos van desbloqueados y la cuadrícula del catálogo, en su orden. */
export function AchievementsPage() {
  const achievements = useAchievements();
  const isRetrying = achievements.error !== null && achievements.isFetching;

  return (
    <section className="@container flex flex-col gap-6">
      <h1 className="text-3xl font-extrabold text-primary @3xl:text-4xl">
        Logros <span aria-hidden="true">🏅</span>
      </h1>
      {achievements.isPending || isRetrying ? (
        <AchievementsSkeleton />
      ) : achievements.error ? (
        <ErrorState
          message={achievements.error.message}
          onRetry={() => void achievements.refetch()}
        />
      ) : (
        <>
          <AchievementsHeader data={achievements.data} />
          <ul aria-label="Catálogo de logros" className={GRID}>
            {achievements.data.items.map((item) => (
              <li key={item.code} className="flex min-w-0 flex-col">
                <AchievementCard item={item} />
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

function headerNote(unlocked: number, total: number): string {
  if (total > 0 && unlocked >= total) return '¡Los tienes todos! Eres leyenda.';
  if (unlocked === 0) return 'Estudia, juega y practica gramática para ganar el primero.';
  const left = total - unlocked;
  return left === 1 ? '¡Solo te falta uno!' : `Te faltan ${left}. ¡Sigue así!`;
}

function AchievementsHeader({ data }: { data: AchievementsDto }) {
  const { unlocked, total } = data;
  const percent = total > 0 ? Math.round((unlocked / total) * 100) : 0;
  return (
    <Card className="relative flex items-center gap-4 overflow-hidden border-gold-fill/60 bg-gold-fill/10">
      <span aria-hidden="true" className="text-5xl @md:text-6xl">
        🏅
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <p className="text-xl font-extrabold @md:text-2xl">
          <span className="text-brand-gradient">{unlocked}</span> de {total} desbloqueados
        </p>
        <div
          role="progressbar"
          aria-label="Logros desbloqueados"
          aria-valuemin={0}
          aria-valuemax={total}
          aria-valuenow={unlocked}
          aria-valuetext={`${unlocked} de ${total} logros`}
          className="h-4 overflow-hidden rounded-full bg-border"
        >
          <div
            className="h-full rounded-full bg-brand-warm shadow-[inset_0_-4px_0_0_rgb(0_0_0/0.15)] transition-[width] duration-700 motion-reduce:transition-none"
            style={{ width: `${percent}%` }}
          />
        </div>
        <p className="text-sm font-semibold text-muted">{headerNote(unlocked, total)}</p>
      </div>
    </Card>
  );
}

function AchievementsSkeleton() {
  return (
    <div aria-busy="true" className="flex flex-col gap-6">
      <span className="sr-only">Cargando tus logros…</span>
      <Skeleton className="h-28 w-full" />
      <div className={GRID}>
        {Array.from({ length: 8 }, (_, index) => (
          <Skeleton key={index} className="h-48" />
        ))}
      </div>
    </div>
  );
}
