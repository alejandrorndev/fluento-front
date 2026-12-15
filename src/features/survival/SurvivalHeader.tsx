import { Button } from '@/shared/ui/Button';
import { Hearts } from './Hearts';

type SurvivalHeaderProps = {
  lives: number;
  maxLives: number;
  score: number;
  bestScore: number;
  /** Puntos de la partida, ya sumados a tu total en cada acierto (corte 5.1). */
  points: number;
  /** "Terminar partida"; null cuando ya terminó (se está viendo la última corrección). */
  onEnd: (() => void) | null;
};

/** Corazones, aciertos, puntos ganados y récord de la partida, con el botón para terminarla. */
export function SurvivalHeader({
  lives,
  maxLives,
  score,
  bestScore,
  points,
  onEnd,
}: SurvivalHeaderProps) {
  return (
    <section aria-label="Estado de la partida" className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Hearts lives={lives} maxLives={maxLives} />
        <div className="flex gap-2">
          <p className="inline-flex items-center gap-1 rounded-full border-2 border-success/40 bg-success/10 px-3 py-0.5 font-extrabold">
            <span aria-hidden="true">🎯</span>
            <span className="sr-only">Aciertos: </span>
            {score}
          </p>
          <p className="inline-flex items-center gap-1 rounded-full border-2 border-streak/40 bg-streak/10 px-3 py-0.5 font-extrabold">
            <span aria-hidden="true">⭐</span>
            <span className="sr-only">Puntos ganados: </span>
            {points}
          </p>
          <p className="inline-flex items-center gap-1 rounded-full border-2 border-gold-fill/60 bg-gold-fill/15 px-3 py-0.5 font-extrabold">
            <span aria-hidden="true">🏆</span>
            <span className="sr-only">Récord: </span>
            {bestScore}
          </p>
        </div>
      </div>
      {onEnd && (
        <Button variant="secondary" onClick={onEnd} className="self-end text-sm">
          Terminar partida
        </Button>
      )}
    </section>
  );
}
