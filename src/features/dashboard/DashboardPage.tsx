import { Card } from '@/shared/ui/Card';
import { ErrorState } from '@/shared/ui/ErrorState';
import { Skeleton } from '@/shared/ui/Skeleton';
import type { DashboardUserDto } from './api';
import { GameCards } from './GameCards';
import { useDashboard } from './queries';
import { TodayCard } from './TodayCard';
import { VocabularyProgress } from './VocabularyProgress';

/** `/`: panel con lo que toca hoy, la racha, los puntos y el progreso del vocabulario. */
export function DashboardPage() {
  const dashboard = useDashboard();
  const isRetrying = dashboard.error !== null && dashboard.isFetching;

  if (dashboard.isPending || isRetrying) return <DashboardSkeleton />;
  if (dashboard.error) {
    return (
      <section className="flex flex-col gap-6">
        <h1 className="text-3xl font-extrabold text-primary">Inicio</h1>
        <ErrorState message={dashboard.error.message} onRetry={() => void dashboard.refetch()} />
      </section>
    );
  }

  const { user, stats, today, vocabulary } = dashboard.data;
  return (
    <section className="flex flex-col gap-6">
      <Greeting user={user} />
      <TodayCard today={today} studiedToday={stats.studiedToday} />
      <GameCards stats={stats} />
      <VocabularyProgress vocabulary={vocabulary} />
    </section>
  );
}

function Greeting({ user }: { user: DashboardUserDto }) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-3">
      <h1 className="text-3xl font-extrabold text-primary">
        ¡Hola, {user.name}! <span aria-hidden="true">👋</span>
      </h1>
      <p className="inline-flex items-center gap-2 font-bold text-muted">
        Tu nivel de inglés
        <span className="rounded-xl bg-primary px-2.5 py-0.5 font-extrabold text-on-primary shadow-[0_2px_0_0_rgb(0_0_0/0.2)]">
          {user.cefrLevel}
        </span>
      </p>
    </header>
  );
}

function DashboardSkeleton() {
  return (
    <div aria-busy="true" className="flex flex-col gap-6">
      <span className="sr-only">Cargando tu panel…</span>
      <Skeleton className="h-9 w-2/3" />
      <Card className="flex flex-col gap-3">
        <Skeleton className="h-7 w-24" />
        <Skeleton className="h-6 w-full" />
        <Skeleton className="h-11 w-40" />
      </Card>
      <div className="grid gap-4 sm:grid-cols-2">
        <Skeleton className="h-24" />
        <Skeleton className="h-24" />
      </div>
      <Skeleton className="h-28 w-full" />
    </div>
  );
}
