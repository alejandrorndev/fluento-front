import { Link } from 'react-router';
import { ChevronRightIcon, GrammarIcon, MedalIcon } from '@/app/shell/icons';
import type { DashboardAchievementsDto } from '@/features/achievements/api';
import type { MeStatsDto } from '@/features/gamification/api';
import { levelProgress } from '@/features/gamification/level-progress';
import type { DashboardGrammarDto } from '@/features/grammar/api';
import type {
  DashboardDailyBonusDto,
  DashboardDailyGoalsDto,
  DashboardLevelProgressDto,
  DashboardLevelUpDto,
} from './api';
import { cellClasses, focusRing } from './cell';
import { ProgressBar } from './ProgressBar';

/** "Bonus de racha 🏆": +N puntos al cumplir las 3 metas de hoy, con un segmento por meta. */
export function BonusCard({
  bonus,
  goals,
  className = '',
}: {
  bonus: DashboardDailyBonusDto;
  goals: DashboardDailyGoalsDto;
  className?: string;
}) {
  const { completedCount, total } = goals;
  return (
    <section
      aria-labelledby="daily-bonus-title"
      className={cellClasses('bonus', `@container flex items-center gap-3 @sm:gap-4 ${className}`)}
    >
      <div
        aria-hidden="true"
        className={`flex size-12 flex-none items-center justify-center rounded-2xl bg-gold-fill/30 text-3xl @sm:size-16 @sm:text-4xl ${bonus.awarded ? 'motion-safe:animate-pop' : ''}`}
      >
        🏆
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <div className="flex items-center justify-between gap-3">
          <h2 id="daily-bonus-title" className="min-w-0 text-base font-extrabold @sm:text-lg">
            Bonus de racha
          </h2>
          <p className="inline-flex flex-none items-center gap-1 rounded-full bg-surface px-2.5 py-0.5 font-extrabold whitespace-nowrap text-foreground ring-2 ring-gold-fill/60">
            +{bonus.points} <span aria-hidden="true">⭐</span>
            <span className="sr-only">puntos</span>
          </p>
        </div>
        {bonus.awarded ? (
          <div className="flex flex-col gap-0.5">
            <p role="status" className="font-extrabold text-success-strong">
              <span aria-hidden="true">🎉 </span>¡Bonus conseguido!
            </p>
            <p className="text-sm text-muted">
              Cumpliste las {total} metas de hoy: los {bonus.points} puntos ya están en tu total.
            </p>
          </div>
        ) : (
          <p className="text-sm text-muted">
            Completa las {total} metas de hoy y ganas el{' '}
            <strong className="font-extrabold text-foreground">bonus de racha</strong>.
          </p>
        )}
        <div className="flex flex-wrap items-center gap-x-3.5 gap-y-2">
          <ol
            aria-label={`Metas cumplidas: ${completedCount} de ${total}`}
            className="flex gap-1.5"
          >
            {Array.from({ length: total }, (_, index) => (
              <li
                key={index}
                className={`h-2 w-10 rounded-full ${index < completedCount ? 'bg-gold' : 'bg-gold/20'}`}
              >
                <span className="sr-only">
                  {index < completedCount ? 'Meta cumplida' : 'Meta pendiente'}
                </span>
              </li>
            ))}
          </ol>
          <p aria-hidden="true" className="text-sm font-bold text-muted">
            {completedCount} de {total} completadas
          </p>
        </div>
      </div>
    </section>
  );
}

/** ⭐ puntos, nivel de juego con su barra y el acceso a Logros. */
export function PointsCard({
  stats,
  achievements,
  className = '',
}: {
  stats: MeStatsDto;
  achievements: DashboardAchievementsDto;
  className?: string;
}) {
  const { nextLevel, current, missing } = levelProgress(stats);
  return (
    <section
      aria-labelledby="points-card-title"
      className={cellClasses('default', `flex flex-col justify-between gap-3 ${className}`)}
    >
      <div>
        <h2 id="points-card-title" className="text-sm font-bold text-muted">
          Puntos
        </h2>
        <p className="mt-1.5 flex items-center gap-2 text-3xl font-extrabold">
          <span aria-hidden="true">⭐</span>
          {stats.totalPoints}
        </p>
      </div>
      <div className="flex flex-col gap-1.5">
        <p className="text-sm font-extrabold text-gold">Nivel de juego {stats.gameLevel}</p>
        <ProgressBar
          label={`Puntos para el nivel ${nextLevel}`}
          min={stats.pointsForCurrentLevel}
          max={stats.pointsForNextLevel}
          value={current}
          valueText={`${stats.totalPoints} de ${stats.pointsForNextLevel} puntos`}
          trackClass="bg-gold-fill/25"
          fillClass="bg-gold-fill"
          className="h-2.5"
        />
        <p className="text-xs font-semibold text-muted">
          {missing === 1 ? 'Falta 1 punto' : `Faltan ${missing} puntos`} para el nivel {nextLevel}
        </p>
      </div>
      <Link
        to="/achievements"
        className={`-mx-2 -mb-2 flex min-h-11 items-center gap-2 rounded-xl px-2 font-bold text-primary hover:bg-primary/10 ${focusRing}`}
      >
        <MedalIcon width={20} height={20} />
        <span className="flex-1">Logros</span>{' '}
        <span className="text-sm text-muted">
          {achievements.unlocked}/{achievements.total}
        </span>
      </Link>
    </section>
  );
}

/**
 * Nivel de inglés con una sola barra: el avance hacia el siguiente nivel (`levelProgress`), con
 * las palabras consolidadas y la gramática aprobada en texto. Con `levelUp` la barra llega al
 * 100 % ("Hacia B2 · ¡Listo!") y la invitación a subir va en su tarjeta. En el nivel más alto
 * seleccionable no hay barra.
 */
export function EnglishLevelCard({
  cefrLevel,
  levelChosen,
  levelUp,
  levelProgress: progress,
  className = '',
}: {
  cefrLevel: string;
  levelChosen: boolean;
  levelUp: DashboardLevelUpDto | null;
  levelProgress: DashboardLevelProgressDto;
  className?: string;
}) {
  const ready = levelChosen && levelUp !== null;
  return (
    <section
      aria-labelledby="english-level-title"
      className={cellClasses('default', `flex flex-col justify-between gap-3 ${className}`)}
    >
      <div>
        <h2 id="english-level-title" className="text-sm font-bold text-muted">
          Nivel de inglés
        </h2>
        <p className="mt-1.5 flex flex-wrap items-baseline gap-x-2">
          <span className="text-3xl font-extrabold text-primary">{cefrLevel}</span>
          {!levelChosen && <span className="text-xs font-semibold text-muted">Aún sin elegir</span>}
        </p>
      </div>
      {ready ? (
        <div className="flex flex-col gap-1.5">
          <p className="flex justify-between gap-2 text-sm font-bold text-muted">
            <span>Hacia {levelUp.nextLevel}</span>
            <span className="text-success-strong">¡Listo!</span>
          </p>
          <ProgressBar
            label={`Hacia ${levelUp.nextLevel}`}
            value={100}
            max={100}
            valueText={`Listo para subir a ${levelUp.nextLevel}`}
            trackClass="bg-success/15"
            fillClass="bg-success"
          />
        </div>
      ) : progress.nextLevel ? (
        <div className="flex flex-col gap-1.5">
          <p aria-hidden="true" className="text-sm font-bold text-muted">
            Hacia {progress.nextLevel} · {progress.percent} %
          </p>
          <ProgressBar
            label={`Hacia ${progress.nextLevel}`}
            value={progress.percent}
            max={100}
            valueText={`${progress.percent} %`}
          />
          <p className="text-xs font-semibold text-muted">{progressDetail(progress)}</p>
        </div>
      ) : (
        <p className="text-sm font-bold text-success-strong">Nivel más alto disponible</p>
      )}
      <Link
        to="/vocabulary"
        className={`-mx-2 -mb-2 flex min-h-11 items-center rounded-xl px-2 text-sm font-bold text-primary hover:bg-primary/10 ${focusRing}`}
      >
        Ver todas las palabras
      </Link>
    </section>
  );
}

/** "120/240 palabras consolidadas · gramática 1/4" (sin gramática si el nivel no tiene). */
function progressDetail({
  consolidated,
  required,
  grammarPassed,
  grammarTotal,
}: DashboardLevelProgressDto): string {
  const words = `${consolidated}/${required} palabras consolidadas`;
  return grammarTotal > 0 ? `${words} · gramática ${grammarPassed}/${grammarTotal}` : words;
}

/** "Siguiente lección · Gramática": toda la celda enlaza a la lección (o a la lista, si no queda). */
export function NextLessonCard({
  grammar,
  className = '',
}: {
  grammar: DashboardGrammarDto;
  className?: string;
}) {
  const { nextLesson, passed, total } = grammar;
  return (
    <Link
      to={nextLesson ? `/grammar/${nextLesson.slug}` : '/grammar'}
      className={cellClasses(
        'default',
        `flex items-center gap-4 text-foreground transition hover:border-primary ${focusRing} ${className}`,
      )}
    >
      <span
        aria-hidden="true"
        className="flex size-12 flex-none items-center justify-center rounded-xl bg-primary/15 text-primary"
      >
        <GrammarIcon />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        {nextLesson ? (
          <>
            <span className="text-sm font-bold text-primary">
              {passed === 0 ? 'Empieza por' : 'Siguiente lección'} · Gramática
            </span>{' '}
            <strong className="text-lg font-extrabold break-words">{nextLesson.title}</strong>{' '}
            <span className="text-sm text-muted">
              Lección {nextLesson.order} · {nextLesson.cefrLevel} · {passed}/{total} aprobadas
            </span>
          </>
        ) : (
          <>
            <span className="text-sm font-bold text-primary">Gramática</span>{' '}
            <strong className="text-lg font-extrabold text-success-strong">
              ¡Aprobaste todas las lecciones!
            </strong>{' '}
            <span className="text-sm text-muted">Ver lecciones</span>
          </>
        )}
      </span>
      <ChevronRightIcon aria-hidden="true" className="flex-none text-primary" />
    </Link>
  );
}
