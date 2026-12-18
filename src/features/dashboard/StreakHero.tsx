import type { ComponentType } from 'react';
import { BookIcon, CardsIcon, ChatIcon, CheckIcon, type IconProps } from '@/app/shell/icons';
import type { MeStatsDto } from '@/features/gamification/api';
import type {
  DashboardDailyBonusDto,
  DashboardDailyGoalDto,
  DailyGoalId,
  DashboardDailyGoalsDto,
  DashboardTodayDto,
  DashboardWeekDayDto,
} from './api';
import { cellClasses } from './cell';
import { ProgressBar } from './ProgressBar';
import { TodayActions } from './TodayActions';

const days = (count: number) => (count === 1 ? '1 día' : `${count} días`);

/** Récord de racha: celebra si la actual lo iguala. */
function recordNote({ currentStreak, longestStreak }: MeStatsDto): string {
  if (currentStreak === 0) {
    return longestStreak > 0
      ? `Tu récord: ${days(longestStreak)}. ¡Estudia hoy para empezar otra!`
      : 'Estudia hoy para empezar tu racha.';
  }
  if (currentStreak >= longestStreak) return '¡Es tu récord!';
  return `Tu récord: ${days(longestStreak)}`;
}

type StreakHeroProps = {
  stats: MeStatsDto;
  week: DashboardWeekDayDto[];
  dailyGoals: DashboardDailyGoalsDto;
  /** Para celebrar el bonus en la línea de "día cumplido". */
  dailyBonus?: DashboardDailyBonusDto;
  today: DashboardTodayDto;
  levelChosen: boolean;
  cefrLevel: string;
  className?: string;
};

/**
 * Celda protagonista del Inicio: 🔥 racha con la semana, las metas de hoy y el botón principal
 * (`TodayActions`, con toda la lógica de "qué toca hoy").
 */
export function StreakHero({
  stats,
  week,
  dailyGoals,
  dailyBonus,
  today,
  levelChosen,
  cefrLevel,
  className = '',
}: StreakHeroProps) {
  const { currentStreak, studiedToday } = stats;
  const noStreak = currentStreak === 0;
  // Día cumplido: las barras se cambian por una línea de celebración (la celda no crece).
  const allGoalsDone = dailyGoals.items.length > 0 && dailyGoals.completedCount >= dailyGoals.total;

  return (
    <section
      aria-labelledby="streak-hero-title"
      className={cellClasses(
        'hero',
        // Si la fila del bento es más alta que el contenido, el espacio se reparte entre los bloques.
        `@container flex flex-col gap-5 @4xl/inicio:justify-between short:gap-3 short:p-4 ${className}`,
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
        <div className="flex items-center gap-3">
          <span
            aria-hidden="true"
            className={`text-4xl leading-none ${noStreak ? 'opacity-40 grayscale' : 'motion-safe:animate-pop'}`}
          >
            🔥
          </span>
          <div className="flex flex-col gap-1">
            <h2
              id="streak-hero-title"
              className="text-xl leading-tight font-extrabold text-streak-strong @sm:text-2xl"
            >
              {noStreak ? 'Empieza tu racha' : `${days(currentStreak)} de racha`}
            </h2>
            {!noStreak && !studiedToday && (
              <p className="text-sm font-semibold text-muted">
                Una sesión más y llegas a {days(currentStreak + 1)}.
              </p>
            )}
            <p className="text-sm font-semibold text-muted">{recordNote(stats)}</p>
          </div>
        </div>
        {week.length > 0 && <WeekStrip week={week} />}
      </div>

      {studiedToday && !allGoalsDone && (
        // Con poco alto se omite: "¡Estás al día!" ya lo dice y el botón debe verse sin desplazar.
        <p className="inline-flex items-center gap-1 self-start rounded-full border-2 border-success/50 bg-success/10 px-3 py-1 text-sm font-extrabold text-foreground motion-safe:animate-pop short:hidden">
          <span aria-hidden="true">✅</span> Meta de hoy cumplida
        </p>
      )}

      {/*
        En el celular, racha y botón primero; las metas, debajo. Desde tablet, el orden del diseño,
        salvo con poco alto (celular en horizontal): ahí el botón sigue antes de las metas.
      */}
      {dailyGoals.items.length > 0 && (
        <div data-testid="daily-goals" className="order-last @2xl/inicio:not-short:order-none">
          {allGoalsDone ? (
            <GoalsDone goals={dailyGoals} bonus={dailyBonus} />
          ) : (
            <DailyGoals goals={dailyGoals} />
          )}
        </div>
      )}

      <div data-testid="today-actions">
        <TodayActions
          today={today}
          studiedToday={studiedToday}
          currentStreak={currentStreak}
          levelChosen={levelChosen}
          cefrLevel={cefrLevel}
        />
      </div>
    </section>
  );
}

const WEEKDAY_NAMES: Record<DashboardWeekDayDto['weekday'], string> = {
  L: 'lunes',
  M: 'martes',
  X: 'miércoles',
  J: 'jueves',
  V: 'viernes',
  S: 'sábado',
  D: 'domingo',
};

/** "lunes: estudiado", "jueves (hoy): pendiente", "viernes: por llegar". */
function dayStatus(day: DashboardWeekDayDto, isPast: boolean): string {
  const name = `${WEEKDAY_NAMES[day.weekday]}${day.isToday ? ' (hoy)' : ''}`;
  if (day.studied) return `${name}: estudiado`;
  if (day.isToday) return `${name}: pendiente`;
  return `${name}: ${isPast ? 'sin estudiar' : 'por llegar'}`;
}

/** La semana de lunes a domingo: días estudiados rellenos, hoy punteado si falta. */
function WeekStrip({ week }: { week: DashboardWeekDayDto[] }) {
  const todayIndex = week.findIndex((day) => day.isToday);
  return (
    <ol aria-label="Esta semana" className="flex gap-1 @sm:gap-1.5">
      {week.map((day, index) => {
        const isPast = todayIndex >= 0 && index < todayIndex;
        const circle = day.studied
          ? `bg-streak-strong text-on-primary ${day.isToday ? 'ring-2 ring-primary ring-offset-2 ring-offset-surface' : ''}`
          : day.isToday
            ? 'border-2 border-dashed border-primary text-primary'
            : `border-2 border-border ${isPast ? '' : 'opacity-60'}`;
        return (
          <li key={day.date} className="flex flex-col items-center gap-1">
            <span
              aria-hidden="true"
              className={`flex size-7 items-center @sm:size-8 justify-center rounded-full text-[0.625rem] font-extrabold ${circle}`}
            >
              {day.studied ? (
                <CheckIcon width={15} height={15} strokeWidth={3} />
              ) : day.isToday ? (
                'hoy'
              ) : null}
            </span>
            <span
              aria-hidden="true"
              className={`text-xs ${day.isToday ? 'font-extrabold text-foreground' : 'font-bold text-muted'}`}
            >
              {day.weekday}
            </span>
            <span className="sr-only">{dayStatus(day, isPast)}</span>
          </li>
        );
      })}
    </ol>
  );
}

type GoalLook = {
  icon: ComponentType<IconProps>;
  title: (target: number) => string;
  /** Título corto, para anchos de celular. */
  short: (target: number) => string;
  /** Nombre accesible de la barra. */
  barLabel: string;
  tile: string;
  track: string;
  fill: string;
};

const GOAL_LOOKS: Record<DailyGoalId, GoalLook> = {
  session: {
    icon: BookIcon,
    title: () => 'Completa tu sesión de hoy',
    short: () => 'Sesión de hoy',
    barLabel: 'Sesión de hoy',
    tile: 'bg-primary/15 text-primary',
    track: 'bg-primary/15',
    fill: 'bg-primary',
  },
  newWords: {
    icon: CardsIcon,
    title: (target) =>
      target === 0
        ? 'Hoy no tocan palabras nuevas'
        : target === 1
          ? 'Aprende 1 palabra nueva'
          : `Aprende ${target} palabras nuevas`,
    short: (target) =>
      target === 0
        ? 'Sin palabras nuevas'
        : target === 1
          ? '1 palabra nueva'
          : `${target} palabras nuevas`,
    barLabel: 'Palabras nuevas',
    tile: 'bg-streak/15 text-streak-strong',
    track: 'bg-streak/20',
    fill: 'bg-streak',
  },
  dialogue: {
    icon: ChatIcon,
    title: () => 'Practica un diálogo',
    short: () => 'Un diálogo',
    barLabel: 'Diálogo',
    tile: 'bg-accent/15 text-accent',
    track: 'bg-accent/15',
    fill: 'bg-accent',
  },
};

/** "Metas de hoy · 1 de 3": una fila por meta con su ícono y una barra gruesa. Sin "+N". */
function DailyGoals({ goals }: { goals: DashboardDailyGoalsDto }) {
  return (
    <section aria-labelledby="daily-goals-title" className="flex flex-col gap-2.5">
      <h3 id="daily-goals-title" className="text-lg font-extrabold">
        Metas de hoy · {goals.completedCount} de {goals.total}
      </h3>
      <ul className="flex flex-col gap-2.5">
        {goals.items.map((goal) => (
          <GoalRow key={goal.id} goal={goal} />
        ))}
      </ul>
    </section>
  );
}

/** Día cumplido: "✅ Metas de hoy · 3 de 3" y, si se otorgó, "🏆 +30 conseguido". */
function GoalsDone({
  goals,
  bonus,
}: {
  goals: DashboardDailyGoalsDto;
  bonus?: DashboardDailyBonusDto;
}) {
  return (
    <section
      aria-labelledby="daily-goals-title"
      className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 rounded-2xl border-2 border-success/50 bg-success/10 px-3.5 py-2.5 motion-safe:animate-pop"
    >
      <h3 id="daily-goals-title" className="font-extrabold">
        <span aria-hidden="true">✅ </span>Metas de hoy · {goals.completedCount} de {goals.total}
      </h3>
      {bonus?.awarded && (
        <p className="inline-flex items-center gap-1 rounded-full bg-surface px-2.5 py-0.5 text-sm font-extrabold whitespace-nowrap ring-2 ring-gold-fill/60">
          <span aria-hidden="true">🏆</span>
          <span className="sr-only">Bonus de racha: </span>+{bonus.points}
          <span className="sr-only"> puntos</span> conseguido
        </p>
      )}
    </section>
  );
}

function GoalRow({ goal }: { goal: DashboardDailyGoalDto }) {
  const look = GOAL_LOOKS[goal.id];
  const Icon = look.icon;
  const title = look.title(goal.target);
  // `completed` manda: la sesión puede traer todo respondido (done = target) sin estar terminada.
  const unfinished = !goal.completed && goal.done >= goal.target && goal.target > 0;
  return (
    <li
      className={`flex items-center gap-3.5 rounded-2xl border-2 px-3.5 py-3 ${goal.completed ? 'border-success/50 bg-success/10' : 'border-border'}`}
    >
      <span
        aria-hidden="true"
        className={`flex size-10 flex-none @sm:size-11 items-center justify-center rounded-xl ${look.tile}`}
      >
        <Icon width={22} height={22} />
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <div className="flex items-baseline justify-between gap-2.5">
          <p className="min-w-0 font-extrabold">
            <span className="@sm:hidden">{look.short(goal.target)}</span>
            <span className="hidden @sm:inline">{title}</span>
            {goal.completed && <span className="sr-only"> (cumplida)</span>}
          </p>
          <p
            aria-hidden="true"
            className="inline-flex items-center gap-1 text-sm font-bold whitespace-nowrap text-muted"
          >
            {goal.completed && (
              <CheckIcon width={16} height={16} strokeWidth={3} className="text-success-strong" />
            )}
            {unfinished ? 'Falta terminarla' : `${goal.done} / ${goal.target}`}
          </p>
        </div>
        <ProgressBar
          label={look.barLabel}
          value={goal.done}
          max={goal.target}
          valueText={`${goal.done} de ${goal.target}${unfinished ? ', falta terminarla' : ''}`}
          trackClass={look.track}
          fillClass={look.fill}
        />
      </div>
    </li>
  );
}
