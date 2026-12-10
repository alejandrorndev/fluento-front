import type { SessionProgressDto } from './api';

/** Progreso (crece al agregarse reintentos), puntos y racha de aciertos de la sesión. */
export function SessionHeader({ progress }: { progress: SessionProgressDto }) {
  const { answered, total, pointsEarned, consecutiveCorrect } = progress;
  const percent = total > 0 ? Math.round((answered / total) * 100) : 0;

  return (
    <section aria-label="Progreso de la sesión" className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-bold text-muted">
          <span className="font-extrabold text-foreground">
            {answered} / {total}
          </span>{' '}
          respondidos
        </p>
        <div className="flex gap-2">
          <p className="inline-flex items-center gap-1 rounded-full border-2 border-streak/40 bg-streak/10 px-3 py-0.5 font-extrabold">
            <span aria-hidden="true">⭐</span>
            <span className="sr-only">Puntos: </span>
            {pointsEarned}
          </p>
          <p className="inline-flex items-center gap-1 rounded-full border-2 border-error/40 bg-error/10 px-3 py-0.5 font-extrabold">
            <span aria-hidden="true">🔥</span>
            <span className="sr-only">Racha: </span>
            {consecutiveCorrect}
          </p>
        </div>
      </div>
      <div
        role="progressbar"
        aria-label="Ejercicios respondidos"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={answered}
        aria-valuetext={`${answered} de ${total}`}
        className="h-4 overflow-hidden rounded-full bg-border"
      >
        <div
          className="h-full rounded-full bg-success shadow-[inset_0_-4px_0_0_rgb(0_0_0/0.15)] transition-[width] duration-500 motion-reduce:transition-none"
          style={{ width: `${percent}%` }}
        />
      </div>
    </section>
  );
}
