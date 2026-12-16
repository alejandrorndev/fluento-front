import { useEffect, useRef, type ReactNode } from 'react';
import { useFocusOnMount } from '@/features/study/use-focus-on-mount';
import { Card } from '@/shared/ui/Card';
import type { GrammarChoiceExerciseDto } from './api';
import { splitAtBlank } from './marked-text';

type GrammarChoiceExerciseProps = {
  exercise: GrammarChoiceExerciseDto;
  selected: string | null;
  onSelect: (optionId: string) => void;
  /** Siguiente / Ver resultado: se dibuja bajo las opciones. */
  footer: ReactNode;
  /** Pista bajo la frase (tras varios fallos en el intento). */
  tip?: ReactNode;
};

function isTypingTarget(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))
  );
}

/**
 * Completar el hueco: frase con el hueco (que muestra la opción elegida) y 4 botones grandes.
 * Las teclas 1–4 eligen; "Comprobar" (o Enter) corrige y guarda la respuesta.
 */
export function GrammarChoiceExercise({
  exercise,
  selected,
  onSelect,
  footer,
  tip,
}: GrammarChoiceExerciseProps) {
  const cardRef = useFocusOnMount<HTMLDivElement>();
  const [before, after] = splitAtBlank(exercise.promptEn);
  const chosen = exercise.options.find((option) => option.id === selected);

  const onSelectRef = useRef(onSelect);
  useEffect(() => {
    onSelectRef.current = onSelect;
  });
  const { options } = exercise;
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.altKey || event.ctrlKey || event.metaKey || isTypingTarget(event.target)) return;
      const index = Number(event.key) - 1;
      const option = Number.isInteger(index) ? options[index] : undefined;
      if (!option) return;
      event.preventDefault();
      onSelectRef.current(option.id);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [options]);

  return (
    <Card
      ref={cardRef}
      tabIndex={-1}
      role="region"
      aria-label="Completa la frase"
      className="flex flex-col gap-4 outline-none"
    >
      <p className="font-bold text-muted">Completa la frase</p>
      <p
        lang="en"
        className="rounded-2xl border-l-4 border-primary/50 bg-background px-4 py-4 text-2xl leading-relaxed font-bold break-words"
      >
        {before}
        <span
          className={`mx-0.5 inline-block min-w-16 rounded-lg border-b-4 px-2 text-center ${
            chosen ? 'border-primary bg-primary/15 text-primary' : 'border-muted text-transparent'
          }`}
        >
          {chosen ? chosen.text : <span className="sr-only">hueco</span>}
          {!chosen && <span aria-hidden="true">___</span>}
        </span>
        {after}
      </p>
      {tip}

      <div role="group" aria-label="Opciones" className="grid gap-3 sm:grid-cols-2">
        {options.map((option, index) => {
          const isSelected = option.id === selected;
          return (
            <button
              key={option.id}
              type="button"
              aria-pressed={isSelected}
              aria-keyshortcuts={String(index + 1)}
              onClick={() => onSelect(option.id)}
              className={`flex min-h-16 items-center gap-3 rounded-2xl border-2 px-4 py-3 text-left text-lg font-bold shadow-[0_4px_0_0_var(--border)] transition hover:-translate-y-0.5 hover:border-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary active:translate-y-0.5 active:shadow-none motion-reduce:transition-none motion-reduce:hover:translate-y-0 ${
                isSelected ? 'border-primary bg-primary/15' : 'border-border bg-surface'
              }`}
            >
              <kbd
                aria-hidden="true"
                className={`grid size-8 shrink-0 place-items-center rounded-lg border-2 font-sans text-sm ${
                  isSelected
                    ? 'border-primary bg-primary text-on-primary'
                    : 'border-border bg-background text-muted'
                }`}
              >
                {index + 1}
              </kbd>
              <span lang="en" className="min-w-0 break-words">
                {option.text}
              </span>
            </button>
          );
        })}
      </div>
      <p className="hidden text-sm text-muted sm:block">
        Consejo: elige con las teclas 1 a 4 y sigue con Enter.
      </p>
      {footer}
    </Card>
  );
}
