import { useEffect, useRef, useState } from 'react';
import type { ApiError } from '@/shared/api/api-error';
import { Card } from '@/shared/ui/Card';
import type { ChoiceExerciseDto } from './api';
import { AnswerErrorAlert, RetryBadge, SpokenSentence, SpokenTerm, WordTags } from './parts';
import { TipBox } from './TipBox';
import { useFocusOnMount } from './use-focus-on-mount';

type ChoiceExerciseProps = {
  exercise: ChoiceExerciseDto;
  submitting: boolean;
  error: ApiError | null;
  onAnswer: (optionId: string) => void;
  /** La sesión ya acumula fallos suficientes: se muestra la pista (si el ejercicio la trae). */
  hintUnlocked?: boolean;
};

function isTypingTarget(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))
  );
}

/**
 * Opción múltiple: término y frase, cuatro significados. Responde con clic o con las teclas 1–4.
 * Con pista (tras varios fallos en la sesión, o si la palabra la necesita) dos opciones incorrectas
 * quedan tachadas y no se pueden elegir.
 */
export function ChoiceExercise({
  exercise,
  submitting,
  error,
  onAnswer,
  hintUnlocked = false,
}: ChoiceExerciseProps) {
  const [selected, setSelected] = useState<string | null>(null);
  const cardRef = useFocusOnMount<HTMLDivElement>();
  const hint = hintUnlocked || exercise.needsHint ? (exercise.hint ?? null) : null;
  const eliminated = new Set(hint?.eliminatedOptionIds ?? []);

  const choose = (optionId: string) => {
    if (submitting || eliminated.has(optionId)) return;
    setSelected(optionId);
    onAnswer(optionId);
  };
  // El listener del teclado siempre llama a la versión más reciente de `choose`.
  const chooseRef = useRef(choose);
  useEffect(() => {
    chooseRef.current = choose;
  });

  const { options } = exercise;
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.altKey || event.ctrlKey || event.metaKey || isTypingTarget(event.target)) return;
      const index = Number(event.key) - 1;
      const option = Number.isInteger(index) ? options[index] : undefined;
      if (!option) return;
      event.preventDefault();
      chooseRef.current(option.id);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [options]);

  return (
    <Card
      ref={cardRef}
      tabIndex={-1}
      role="region"
      aria-label="Elige el significado"
      className="flex flex-col gap-4 outline-none"
    >
      {exercise.isRetry && <RetryBadge />}
      <p className="font-bold text-muted">¿Qué significa?</p>
      {/* El término ya está a la vista y se responde en español: oírlo no regala la respuesta. */}
      <SpokenTerm term={exercise.word.term} className="text-4xl" />
      <WordTags partOfSpeech={exercise.word.partOfSpeech} cefrLevel={exercise.word.cefrLevel} />
      {/* Las palabras propias pueden no tener ejemplo. */}
      {exercise.prompt.exampleEn && (
        <SpokenSentence sentence={exercise.prompt.exampleEn} term={exercise.word.term} />
      )}

      {hint && <TipBox>Quitamos dos opciones que no son.</TipBox>}

      <div role="group" aria-label="Opciones" className="grid gap-3 sm:grid-cols-2">
        {options.map((option, index) => {
          const isSelected = option.id === selected;
          const isEliminated = eliminated.has(option.id);
          return (
            <button
              key={option.id}
              type="button"
              aria-pressed={isSelected}
              aria-disabled={isEliminated || undefined}
              aria-keyshortcuts={isEliminated ? undefined : String(index + 1)}
              disabled={submitting}
              onClick={() => choose(option.id)}
              className={`flex min-h-16 items-center gap-3 rounded-2xl border-2 px-4 py-3 text-left text-lg font-bold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-wait motion-reduce:transition-none ${
                isEliminated
                  ? 'cursor-not-allowed border-dashed border-border bg-background text-muted line-through opacity-60'
                  : `shadow-[0_4px_0_0_var(--border)] hover:-translate-y-0.5 hover:border-primary active:translate-y-0.5 active:shadow-none motion-reduce:hover:translate-y-0 ${
                      isSelected ? 'border-primary bg-primary/15' : 'border-border bg-surface'
                    }`
              }`}
            >
              <kbd
                aria-hidden="true"
                className="grid size-8 shrink-0 place-items-center rounded-lg border-2 border-border bg-background font-sans text-sm text-muted"
              >
                {index + 1}
              </kbd>
              <span className="min-w-0 break-words">{option.text}</span>
              {isEliminated && <span className="sr-only"> (descartada)</span>}
            </button>
          );
        })}
      </div>
      <p className="hidden text-sm text-muted sm:block">
        Consejo: también puedes responder con las teclas 1 a 4.
      </p>

      {error && selected && !submitting && (
        <AnswerErrorAlert error={error} onRetry={() => choose(selected)} />
      )}
    </Card>
  );
}
