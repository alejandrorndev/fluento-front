import type { ReactNode } from 'react';
import { AchievementsCard } from '@/features/achievements/AchievementsCard';
import { DialoguesCard } from '@/features/dialogues/DialoguesCard';
import { GrammarCard } from '@/features/grammar/GrammarCard';
import { LevelBadge } from '@/features/profile/LevelBadge';
import { ContinuePlacementCard } from '@/features/placement';
import { LevelWelcome } from '@/features/profile/LevelWelcome';
import { PronunciationCard } from '@/features/pronunciation/PronunciationCard';
import { SurvivalCard } from '@/features/survival/SurvivalCard';
import { Card } from '@/shared/ui/Card';
import { ErrorState } from '@/shared/ui/ErrorState';
import { Skeleton } from '@/shared/ui/Skeleton';
import type { DashboardUserDto } from './api';
import { GameCards } from './GameCards';
import { GuestBanner } from './GuestBanner';
import { EnglishLevelUpCard } from './EnglishLevelUpCard';
import { ListeningCard } from './ListeningCard';
import { useDashboard } from './queries';
import { StoriesCard } from './StoriesCard';
import { TodayCard } from './TodayCard';
import { VocabularyProgress } from './VocabularyProgress';

/**
 * `/`: panel con lo que toca hoy, la racha, los puntos y el progreso del vocabulario.
 * La primera vez pide el nivel con una bienvenida y no deja estudiar hasta elegirlo.
 *
 * Diseño por ancho del contenido (consultas de contenedor, no de pantalla, porque el menú lateral
 * se come parte del ancho): una columna; con ≥ 672 px, "Hoy" a la izquierda (3/5, y 2/3 desde
 * 1024 px) con "Gramática", "Diálogos" e "Historias" debajo, y a la derecha racha, puntos, nivel,
 * Supervivencia, logros y vocabulario.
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

  const { user, stats, today, vocabulary, grammar } = dashboard.data;
  const { achievements } = dashboard.data;
  const { dialogues } = dashboard.data;
  const { stories, levelUp } = dashboard.data;
  return (
    <section className="@container flex flex-col gap-6">
      <Greeting user={user} />
      {!user.levelChosen && <LevelWelcome />}
      <DashboardColumns
        main={
          <>
            <GuestBanner />
            <ContinuePlacementCard />
            {user.levelChosen && levelUp && (
              <EnglishLevelUpCard levelUp={levelUp} currentLevel={user.cefrLevel} />
            )}
            <TodayCard
              today={today}
              studiedToday={stats.studiedToday}
              levelChosen={user.levelChosen}
              cefrLevel={user.cefrLevel}
            />
            <GrammarCard grammar={grammar} />
            <DialoguesCard dialogues={dialogues} />
            <StoriesCard stories={stories} />
          </>
        }
        side={
          <>
            <GameCards stats={stats} />
            <SurvivalCard />
            <ListeningCard listening={dashboard.data.listening} />
            <PronunciationCard pronunciation={dashboard.data.pronunciation} />
            <AchievementsCard summary={achievements} />
            <VocabularyProgress vocabulary={vocabulary} />
          </>
        }
      />
    </section>
  );
}

/**
 * Columna principal y lateral. La lateral es su propio contenedor: en tablet (una columna ancha)
 * reparte sus tarjetas de dos en dos; en la columna derecha del computador van una debajo de otra.
 */
function DashboardColumns({ main, side }: { main: ReactNode; side: ReactNode }) {
  return (
    <div className="grid gap-6 @2xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] @2xl:items-start @5xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
      <div className="flex min-w-0 flex-col gap-6">{main}</div>
      <div className="@container min-w-0">
        <div className="grid gap-4 @xl:grid-cols-2">{side}</div>
      </div>
    </div>
  );
}

function Greeting({ user }: { user: DashboardUserDto }) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-3">
      <h1 className="text-3xl font-extrabold text-primary @3xl:text-4xl">
        ¡Hola, {user.name}! <span aria-hidden="true">👋</span>
      </h1>
      {/* Sin nivel elegido, la bienvenida pregunta por él: la insignia esperaría a esa respuesta. */}
      {user.levelChosen && <LevelBadge level={user.cefrLevel} />}
    </header>
  );
}

function DashboardSkeleton() {
  return (
    <div aria-busy="true" className="@container flex flex-col gap-6">
      <span className="sr-only">Cargando tu panel…</span>
      <Skeleton className="h-9 w-2/3 max-w-md" />
      <DashboardColumns
        main={
          <Card className="flex flex-col gap-3">
            <Skeleton className="h-7 w-24" />
            <Skeleton className="h-6 w-full" />
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-11 w-40" />
          </Card>
        }
        side={
          <>
            <Skeleton className="h-24" />
            <Skeleton className="h-24" />
            <Skeleton className="h-28 @xl:col-span-2" />
          </>
        }
      />
    </div>
  );
}
