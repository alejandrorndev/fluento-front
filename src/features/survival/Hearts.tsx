import { useState } from 'react';
import { livesLabel } from './survival-state';

type HeartsProps = { lives: number; maxLives: number };

/** Corazones llenos (vidas) y vacíos (perdidas). El que se acaba de perder tiembla si hay movimiento. */
export function Hearts({ lives, maxLives }: HeartsProps) {
  // Vidas de la última vez que se pintó: al bajar, el corazón recién vaciado se anima.
  const [previous, setPrevious] = useState(lives);
  const [lostIndex, setLostIndex] = useState<number | null>(null);
  if (lives !== previous) {
    setPrevious(lives);
    setLostIndex(lives < previous ? lives : null);
  }

  return (
    <p className="flex items-center gap-1">
      <span className="sr-only">{livesLabel(lives, maxLives)}</span>
      {Array.from({ length: maxLives }, (_, index) => {
        const full = index < lives;
        const justLost = index === lostIndex;
        return (
          <svg
            key={justLost ? `lost-${lives}` : index}
            aria-hidden="true"
            data-testid={full ? 'heart-full' : 'heart-empty'}
            viewBox="0 0 24 24"
            className={`size-7 sm:size-8 ${
              full ? 'fill-error text-error' : 'fill-none stroke-2 text-muted/50'
            } ${justLost ? 'motion-safe:animate-heart-lost' : ''}`}
            stroke="currentColor"
            strokeLinejoin="round"
          >
            <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
          </svg>
        );
      })}
    </p>
  );
}
