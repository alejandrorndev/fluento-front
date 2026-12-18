import { LevelBadge } from '@/features/profile/LevelBadge';
import { ContinuePlacementCard } from '@/features/placement';
import { LevelWelcome } from '@/features/profile/LevelWelcome';
import { ErrorState } from '@/shared/ui/ErrorState';
import { Skeleton } from '@/shared/ui/Skeleton';
import type { DashboardDto, DashboardUserDto } from './api';
import { BonusCard, EnglishLevelCard, NextLessonCard, PointsCard } from './BentoCells';
import { GuestBanner } from './GuestBanner';
import { EnglishLevelUpCard } from './EnglishLevelUpCard';
import { PracticeStrip } from './PracticeStrip';
import { useDashboard } from './queries';
import { StreakHero } from './StreakHero';
import { isUpToDate } from './today-plan';

/**
 * Rejilla del bento: 1 columna en el celular, 2 en tablet y 4 en el computador. Las celdas se
 * estiran hasta el alto de su fila: sin huecos entre la celda protagonista y la columna derecha.
 */
const BENTO = 'grid gap-4 @2xl/inicio:grid-cols-2 @4xl/inicio:grid-cols-4';
const HERO = '@2xl/inicio:col-span-2 @4xl/inicio:row-span-3';
const WIDE = '@2xl/inicio:col-span-2';
const FULL = '@2xl/inicio:col-span-2 @4xl/inicio:col-span-4';

/**
 * Reparto del bento en el computador según el alto de la celda protagonista, para que las dos
 * columnas queden parejas (en el celular y en tablet el orden no cambia):
 * - `normal`: a la derecha, bonus, puntos y nivel, y siguiente lección; Practicar debajo, a lo ancho.
 * - `long` (al día con metas pendientes: las barras más "¡Estás al día!"): Practicar pasa a la
 *   columna derecha, debajo de la siguiente lección.
 * - `short` (día cumplido: metas en una línea y nada pendiente): a la derecha, bonus, puntos y
 *   nivel; la siguiente lección y Practicar debajo, a lo ancho.
 */
type BentoLayout = 'normal' | 'long' | 'short';

const LAYOUTS: Record<BentoLayout, { hero: string; next: string; practice: string }> = {
  normal: { hero: HERO, next: WIDE, practice: FULL },
  long: { hero: '@2xl/inicio:col-span-2 @4xl/inicio:row-span-4', next: WIDE, practice: WIDE },
  short: { hero: '@2xl/inicio:col-span-2 @4xl/inicio:row-span-2', next: FULL, practice: FULL },
};

function bentoLayout({ today, dailyGoals }: DashboardDto): BentoLayout {
  if (dailyGoals.items.length === 0 || !isUpToDate(today)) return 'normal';
  return dailyGoals.completedCount >= dailyGoals.total ? 'short' : 'long';
}

/**
 * `/`: el Inicio en bento (diseño "H · Bento + Motivación"). Arriba, el saludo y las tarjetas que
 * aplican (bienvenida para elegir nivel, invitado, examen a medias, subir de nivel). Debajo, la
 * celda protagonista (🔥 racha con la semana, metas de hoy y el botón principal) y, a su lado, el
 * bonus de racha, ⭐ puntos (con Logros), el nivel de inglés con su avance y la siguiente
 * lección de gramática; al final, la franja "Practicar".
 *
 * Diseño por ancho del contenido (consultas de contenedor, no de pantalla, porque el menú lateral
 * se come parte del ancho): una columna; desde 672 px, dos; desde 896 px, el bento de cuatro.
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

  const { user, stats, today, grammar, levelUp, levelProgress } = dashboard.data;
  const { week, dailyGoals, dailyBonus } = dashboard.data;
  const layout = LAYOUTS[bentoLayout(dashboard.data)];
  return (
    <section className="@container/inicio flex flex-col gap-6 short:gap-3">
      <Greeting user={user} />
      {!user.levelChosen && <LevelWelcome />}
      <ContinuePlacementCard />
      {user.levelChosen && levelUp && (
        <EnglishLevelUpCard levelUp={levelUp} currentLevel={user.cefrLevel} />
      )}
      <div className={BENTO}>
        <StreakHero
          className={layout.hero}
          stats={stats}
          week={week}
          dailyGoals={dailyGoals}
          dailyBonus={dailyBonus}
          today={today}
          levelChosen={user.levelChosen}
          cefrLevel={user.cefrLevel}
        />
        {dailyGoals.items.length > 0 && (
          <BonusCard className={WIDE} bonus={dailyBonus} goals={dailyGoals} />
        )}
        <PointsCard stats={stats} achievements={dashboard.data.achievements} />
        <EnglishLevelCard
          cefrLevel={user.cefrLevel}
          levelChosen={user.levelChosen}
          levelUp={levelUp}
          levelProgress={levelProgress}
        />
        <NextLessonCard className={layout.next} grammar={grammar} />
        <PracticeStrip
          className={layout.practice}
          narrow={layout.practice === WIDE}
          dialogues={dashboard.data.dialogues}
          stories={dashboard.data.stories}
          listening={dashboard.data.listening}
          pronunciation={dashboard.data.pronunciation}
          grammar={grammar}
        />
      </div>
      {/* Invitado: la invitación a crear cuenta va al final, para no empujar el bento hacia abajo. */}
      <GuestBanner />
    </section>
  );
}

function Greeting({ user }: { user: DashboardUserDto }) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex flex-col gap-1">
        <h1 className="text-3xl font-extrabold text-primary @3xl:text-4xl short:text-2xl">
          ¡Hola, {user.name}! <span aria-hidden="true">👋</span>
        </h1>
        <p className="font-semibold text-muted short:hidden">Un poco cada día y lo consigues.</p>
      </div>
      {/* Sin nivel elegido, la bienvenida pregunta por él: la insignia esperaría a esa respuesta. */}
      {user.levelChosen && <LevelBadge level={user.cefrLevel} />}
    </header>
  );
}

function DashboardSkeleton() {
  return (
    <div aria-busy="true" className="@container/inicio flex flex-col gap-6">
      <span className="sr-only">Cargando tu panel…</span>
      <Skeleton className="h-9 w-2/3 max-w-md" />
      <div className={BENTO}>
        <Skeleton className={`h-96 ${HERO}`} />
        <Skeleton className={`h-28 ${WIDE}`} />
        <Skeleton className="h-36" />
        <Skeleton className="h-36" />
        <Skeleton className={`h-24 ${WIDE}`} />
        <Skeleton className={`h-28 ${FULL}`} />
      </div>
    </div>
  );
}
