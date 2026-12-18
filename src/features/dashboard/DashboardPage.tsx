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

/**
 * Bento del Inicio. En el celular, una columna; en tablet, dos (la racha a lo ancho). En el
 * computador, dos columnas independientes que se apilan con su alto natural: nada se estira ni
 * deja huecos. Hasta tablet las columnas son `contents` y el orden lo da `order-*`; en el
 * computador cada columna es un flex vertical y manda el orden del DOM.
 */
const BENTO = 'grid gap-4 @2xl/inicio:grid-cols-2 @4xl/inicio:items-start';
const COLUMN = 'contents @4xl/inicio:flex @4xl/inicio:flex-col @4xl/inicio:gap-4';
const PAIR = 'contents @4xl/inicio:grid @4xl/inicio:grid-cols-2 @4xl/inicio:gap-4';
const WIDE = '@2xl/inicio:col-span-2';
/** En el computador manda el orden del DOM de cada columna. */
const DOM_ORDER = '@4xl/inicio:order-none';
/** Orden en el celular y en tablet; en el computador, el del DOM de cada columna. */
const ORDER = {
  hero: `order-1 ${WIDE} ${DOM_ORDER}`,
  bonus: `order-2 ${WIDE} ${DOM_ORDER}`,
  points: `order-3 ${DOM_ORDER}`,
  level: `order-4 ${DOM_ORDER}`,
  next: `order-5 ${WIDE} ${DOM_ORDER}`,
  practice: `order-6 ${WIDE} ${DOM_ORDER}`,
} as const;

/**
 * Reparto de las dos columnas del computador según el alto de la racha (sin medir: por estado):
 * - `goals`: la racha lleva las barras de las metas (o no hay metas) y es alta. Izquierda: racha y
 *   siguiente lección; derecha: bonus, puntos y nivel, y Practicar.
 * - `done`: día cumplido, las metas en una línea y la racha es corta. Izquierda: racha y bonus;
 *   derecha: puntos y nivel, siguiente lección y Practicar.
 */
type BentoLayout = 'goals' | 'done';

function bentoLayout({ dailyGoals }: DashboardDto): BentoLayout {
  const { items, completedCount, total } = dailyGoals;
  return items.length > 0 && completedCount >= total ? 'done' : 'goals';
}

/**
 * `/`: el Inicio en bento (diseño "H · Bento + Motivación"). Arriba, el saludo y las tarjetas que
 * aplican (bienvenida para elegir nivel, invitado, examen a medias, subir de nivel). Debajo, la
 * celda protagonista (🔥 racha con la semana, metas de hoy y el botón principal), el bonus de
 * racha, ⭐ puntos (con Logros), el nivel de inglés con su avance, la siguiente lección de
 * gramática y la franja "Practicar".
 *
 * Diseño por ancho del contenido (consultas de contenedor, no de pantalla, porque el menú lateral
 * se come parte del ancho): una columna; desde 672 px, dos; desde 896 px, dos columnas
 * independientes (ver `BENTO` y `bentoLayout`).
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
  const layout = bentoLayout(dashboard.data);
  const bonus = dailyGoals.items.length > 0 && (
    <BonusCard className={ORDER.bonus} bonus={dailyBonus} goals={dailyGoals} />
  );
  const nextLesson = <NextLessonCard className={ORDER.next} grammar={grammar} />;
  const practice = (
    <PracticeStrip
      className={ORDER.practice}
      dialogues={dashboard.data.dialogues}
      stories={dashboard.data.stories}
      listening={dashboard.data.listening}
      pronunciation={dashboard.data.pronunciation}
      grammar={grammar}
    />
  );
  return (
    <section className="@container/inicio flex flex-col gap-6 short:gap-3">
      <Greeting user={user} />
      {!user.levelChosen && <LevelWelcome />}
      <ContinuePlacementCard />
      {user.levelChosen && levelUp && (
        <EnglishLevelUpCard levelUp={levelUp} currentLevel={user.cefrLevel} />
      )}
      <div className={BENTO} data-layout={layout}>
        <div data-testid="bento-left" className={COLUMN}>
          <StreakHero
            className={ORDER.hero}
            stats={stats}
            week={week}
            dailyGoals={dailyGoals}
            dailyBonus={dailyBonus}
            today={today}
            levelChosen={user.levelChosen}
            cefrLevel={user.cefrLevel}
          />
          {layout === 'done' ? bonus : nextLesson}
        </div>
        <div data-testid="bento-right" className={COLUMN}>
          {layout === 'goals' && bonus}
          <div className={PAIR}>
            <PointsCard
              className={ORDER.points}
              stats={stats}
              achievements={dashboard.data.achievements}
            />
            <EnglishLevelCard
              className={ORDER.level}
              cefrLevel={user.cefrLevel}
              levelChosen={user.levelChosen}
              levelUp={levelUp}
              levelProgress={levelProgress}
            />
          </div>
          {layout === 'done' && nextLesson}
          {practice}
        </div>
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
        <div className={COLUMN}>
          <Skeleton className={`h-96 ${ORDER.hero}`} />
          <Skeleton className={`h-24 ${ORDER.next}`} />
        </div>
        <div className={COLUMN}>
          <Skeleton className={`h-28 ${ORDER.bonus}`} />
          <div className={PAIR}>
            <Skeleton className={`h-56 ${ORDER.points}`} />
            <Skeleton className={`h-56 ${ORDER.level}`} />
          </div>
          <Skeleton className={`h-56 ${ORDER.practice}`} />
        </div>
      </div>
    </div>
  );
}
