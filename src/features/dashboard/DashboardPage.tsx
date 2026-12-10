import { LevelBadge } from '@/features/profile/LevelBadge';
import { LevelWelcome } from '@/features/profile/LevelWelcome';
import { SurvivalCard } from '@/features/survival/SurvivalCard';
import { Card } from '@/shared/ui/Card';
import { ErrorState } from '@/shared/ui/ErrorState';
import { Skeleton } from '@/shared/ui/Skeleton';
import type { DashboardUserDto } from './api';
import { GameCards } from './GameCards';
import { useDashboard } from './queries';
import { TodayCard } from './TodayCard';
import { VocabularyProgress } from './VocabularyProgress';

/**
 * `/`: panel con lo que toca hoy, la racha, los puntos y el progreso del vocabulario.
 * La primera vez pide el nivel con una bienvenida y no deja estudiar hasta elegirlo.
 */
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
      {!user.levelChosen && <LevelWelcome />}
      <TodayCard today={today} studiedToday={stats.studiedToday} levelChosen={user.levelChosen} />
      <GameCards stats={stats} />
      <SurvivalCard />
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
      {/* Sin nivel elegido, la bienvenida pregunta por él: la insignia esperaría a esa respuesta. */}
      {user.levelChosen && <LevelBadge level={user.cefrLevel} />}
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
