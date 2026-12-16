import { useEffect, useRef, type ReactNode } from 'react';
import { useFocusOnMount } from '@/features/study/use-focus-on-mount';
import { Button } from '@/shared/ui/Button';
import { Card } from '@/shared/ui/Card';
import type { GrammarOrderExerciseDto } from './api';
import { sentenceFrom } from './practice-state';

type GrammarOrderExerciseProps = {
  exercise: GrammarOrderExerciseDto;
  /** Ids de las palabras ya puestas, en orden. */
  placed: string[];
  onChange: (placed: string[]) => void;
  footer: ReactNode;
  /** Pista bajo la consigna (tras varios fallos en el intento). */
  tip?: ReactNode;
};

const chipClasses =
  'inline-flex min-h-12 items-center rounded-2xl border-2 px-4 py-2 text-lg font-bold transition active:translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary motion-reduce:transition-none';

/**
 * Ordenar palabras: se toca una ficha para ponerla al final de la frase y se toca en la frase para
 * quitarla. Todo son botones (teclado: Tab y Enter). Al mover una ficha el foco pasa a la ficha
 * vecina para no perderse.
 */
export function GrammarOrderExercise({
  exercise,
  placed,
  onChange,
  footer,
  tip,
}: GrammarOrderExerciseProps) {
  const cardRef = useFocusOnMount<HTMLDivElement>();
  const poolRef = useRef<HTMLDivElement>(null);
  const sentenceRef = useRef<HTMLDivElement>(null);
  /** Dónde dejar el foco tras el próximo render: `[zona, índice]`. */
  const pendingFocus = useRef<['pool' | 'sentence', number] | null>(null);

  const pool = exercise.words.filter((word) => !placed.includes(word.id));
  const sentence = sentenceFrom(exercise.words, placed);

  useEffect(() => {
    const target = pendingFocus.current;
    if (!target) return;
    pendingFocus.current = null;
    const [zone, index] = target;
    const container = zone === 'pool' ? poolRef.current : sentenceRef.current;
    const buttons = container ? Array.from(container.querySelectorAll('button')) : [];
    const next = buttons[Math.min(index, buttons.length - 1)];
    if (next) {
      next.focus();
    } else {
      // La zona quedó vacía: el foco pasa a la otra (o al pie, con "Siguiente").
      const other = zone === 'pool' ? sentenceRef.current : poolRef.current;
      const fallback =
        zone === 'pool'
          ? cardRef.current?.querySelector<HTMLButtonElement>('[data-primary-action]')
          : other?.querySelector('button');
      (fallback ?? cardRef.current)?.focus();
    }
  });

  const place = (id: string, poolIndex: number) => {
    pendingFocus.current = ['pool', poolIndex];
    onChange([...placed, id]);
  };
  const remove = (index: number) => {
    pendingFocus.current = ['sentence', index];
    onChange(placed.filter((_, i) => i !== index));
  };
  /** "Deshacer" y "Borrar todo" se desactivan con la frase vacía: el foco vuelve a las fichas. */
  const update = (next: string[]) => {
    if (next.length === 0) pendingFocus.current = ['sentence', 0];
    onChange(next);
  };

  return (
    <Card
      ref={cardRef}
      tabIndex={-1}
      role="region"
      aria-label="Ordena la frase"
      className="flex flex-col gap-4 outline-none"
    >
      <p className="text-xl font-bold">{exercise.promptEs}</p>
      {tip}

      <div
        ref={sentenceRef}
        role="group"
        aria-label="Tu frase"
        className="flex min-h-20 flex-wrap content-start items-center gap-2 rounded-2xl border-2 border-dashed border-primary/50 bg-background p-3"
      >
        {placed.length === 0 ? (
          <p className="text-muted">Toca las palabras en orden para armar la frase.</p>
        ) : (
          placed.map((id, index) => {
            const word = exercise.words.find((candidate) => candidate.id === id);
            if (!word) return null;
            return (
              <button
                key={id}
                type="button"
                lang="en"
                aria-label={`Quitar «${word.text}»`}
                onClick={() => remove(index)}
                className={`${chipClasses} border-primary bg-primary/15 text-foreground hover:bg-primary/25`}
              >
                {word.text}
              </button>
            );
          })
        )}
      </div>
      <p aria-live="polite" className="sr-only">
        {sentence ? `Tu frase: ${sentence}` : 'Tu frase está vacía'}
      </p>

      <div
        ref={poolRef}
        role="group"
        aria-label="Palabras disponibles"
        className="flex min-h-14 flex-wrap gap-2"
      >
        {pool.length === 0 && (
          <p className="self-center font-semibold text-muted">
            <span aria-hidden="true">✓ </span>Usaste todas las palabras. Revisa tu frase y sigue.
          </p>
        )}
        {pool.map((word, index) => (
          <button
            key={word.id}
            type="button"
            lang="en"
            onClick={() => place(word.id, index)}
            className={`${chipClasses} border-border bg-surface shadow-[0_4px_0_0_var(--border)] hover:-translate-y-0.5 hover:border-primary active:shadow-none motion-reduce:hover:translate-y-0`}
          >
            {word.text}
          </button>
        ))}
      </div>

      <div className="flex flex-wrap gap-2">
        <Button
          variant="secondary"
          disabled={placed.length === 0}
          onClick={() => update(placed.slice(0, -1))}
        >
          <span aria-hidden="true">↶</span> Deshacer
        </Button>
        <Button variant="secondary" disabled={placed.length === 0} onClick={() => update([])}>
          Borrar todo
        </Button>
      </div>
      {footer}
    </Card>
  );
}
