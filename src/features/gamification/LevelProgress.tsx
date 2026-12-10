import type { MeStatsDto } from './api';

type LevelProgressProps = {
  stats: Pick<
    MeStatsDto,
    'gameLevel' | 'totalPoints' | 'pointsForCurrentLevel' | 'pointsForNextLevel'
  >;
};

/** Nivel de juego y avance de `pointsForCurrentLevel` a `pointsForNextLevel`. */
export function LevelProgress({ stats }: LevelProgressProps) {
  const { gameLevel, totalPoints, pointsForCurrentLevel, pointsForNextLevel } = stats;
  const nextLevel = gameLevel + 1;
  const span = pointsForNextLevel - pointsForCurrentLevel;
  const current = Math.min(Math.max(totalPoints, pointsForCurrentLevel), pointsForNextLevel);
  const percent = span > 0 ? Math.round(((current - pointsForCurrentLevel) / span) * 100) : 100;
  const missing = Math.max(pointsForNextLevel - totalPoints, 0);

  return (
    <section aria-label="Progreso de nivel" className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="rounded-2xl bg-primary px-3 py-1 text-lg font-extrabold text-on-primary shadow-[0_3px_0_0_rgb(0_0_0/0.2)]">
          Nivel {gameLevel}
        </p>
        <p className="font-bold text-muted">
          <span className="font-extrabold text-foreground">{totalPoints}</span> /{' '}
          {pointsForNextLevel} <span aria-hidden="true">⭐</span>
          <span className="sr-only">puntos</span>
        </p>
      </div>
      <div
        role="progressbar"
        aria-label={`Puntos para el nivel ${nextLevel}`}
        aria-valuemin={pointsForCurrentLevel}
        aria-valuemax={pointsForNextLevel}
        aria-valuenow={current}
        aria-valuetext={`${totalPoints} de ${pointsForNextLevel} puntos`}
        className="h-5 overflow-hidden rounded-full bg-border"
      >
        <div
          className="h-full rounded-full bg-primary shadow-[inset_0_-4px_0_0_rgb(0_0_0/0.15)] transition-[width] duration-700 motion-reduce:transition-none"
          style={{ width: `${percent}%` }}
        />
      </div>
      <p className="font-semibold text-muted">
        {missing === 1 ? 'Falta' : 'Faltan'}{' '}
        <strong className="font-extrabold text-foreground">{missing}</strong>{' '}
        <span aria-hidden="true">⭐</span>
        <span className="sr-only">{missing === 1 ? 'punto' : 'puntos'}</span> para el nivel{' '}
        {nextLevel}
      </p>
    </section>
  );
}
