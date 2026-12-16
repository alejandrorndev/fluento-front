import { useState, type FormEvent } from 'react';
import type { ApiError } from '@/shared/api/api-error';
import { Button } from '@/shared/ui/Button';
import { Card } from '@/shared/ui/Card';
import type { WriteExerciseDto } from './api';
import { writeHintText } from './hints';
import { AnswerErrorAlert, RetryBadge, WordTags } from './parts';
import { TipBox } from './TipBox';
import { useFocusOnMount } from './use-focus-on-mount';

const BLANK = '____';

type WriteExerciseProps = {
  exercise: WriteExerciseDto;
  submitting: boolean;
  error: ApiError | null;
  onAnswer: (text: string) => void;
  /** La sesión ya acumula fallos suficientes: se muestra la pista (si el ejercicio la trae). */
  hintUnlocked?: boolean;
};

/**
 * Escritura: frase con un hueco y el significado como pista; si la palabra no tiene ejemplo
 * (palabra propia), la consigna "Escribe en inglés: …" y un campo sin frase.
 * "Comprobar" también con Enter. Con pista (tras varios fallos en la sesión, o si la palabra la
 * necesita) se dicen la primera letra, el largo y el ejemplo en español.
 */
export function WriteExercise({
  exercise,
  submitting,
  error,
  onAnswer,
  hintUnlocked = false,
}: WriteExerciseProps) {
  const hint = hintUnlocked || exercise.needsHint ? (exercise.hint ?? null) : null;
  const [text, setText] = useState('');
  const inputRef = useFocusOnMount<HTMLInputElement>();
  const inputId = `answer-${exercise.exerciseId}`;
  const canSubmit = text.trim() !== '' && !submitting;

  const submit = (event?: FormEvent) => {
    event?.preventDefault();
    if (canSubmit) onAnswer(text);
  };

  const sentence = exercise.prompt.exampleEnWithBlank;
  // Palabra propia sin ejemplo: se pide la palabra a partir del significado, sin frase.
  const instruction =
    exercise.prompt.instruction ?? `Escribe en inglés: ${exercise.prompt.meaningEs}`;

  return (
    <Card role="region" aria-label="Escribe la palabra" className="flex flex-col gap-4">
      {exercise.isRetry && <RetryBadge />}
      {sentence !== null ? (
        <>
          <p className="font-bold text-muted">Completa la frase</p>
          <WordTags partOfSpeech={exercise.word.partOfSpeech} cefrLevel={exercise.word.cefrLevel} />
          <SentenceWithBlank sentence={sentence} />
          <p className="text-lg">
            <span className="font-bold text-muted">Significado: </span>
            <span className="font-bold text-primary">{exercise.prompt.meaningEs}</span>
          </p>
        </>
      ) : (
        <>
          <WordTags partOfSpeech={exercise.word.partOfSpeech} cefrLevel={exercise.word.cefrLevel} />
          <p className="rounded-2xl border-l-4 border-primary/50 bg-background px-4 py-3 text-xl font-bold text-foreground">
            {instruction}
          </p>
        </>
      )}

      {hint && (
        <TipBox>
          <p>{writeHintText(hint)}.</p>
          {hint.exampleEs && (
            <p className="font-normal">
              <span className="font-bold">Ejemplo: </span>
              {hint.exampleEs}
            </p>
          )}
        </TipBox>
      )}

      <form onSubmit={submit} className="flex flex-col gap-3 sm:flex-row">
        <label htmlFor={inputId} className="sr-only">
          {sentence !== null ? 'Palabra que falta' : 'Palabra en inglés'}
        </label>
        <input
          ref={inputRef}
          id={inputId}
          lang="en"
          value={text}
          onChange={(event) => setText(event.target.value)}
          readOnly={submitting}
          autoComplete="off"
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
          placeholder="Escribe en inglés…"
          className="min-h-12 flex-1 rounded-2xl border-2 border-border bg-background px-4 text-lg font-semibold text-foreground placeholder:text-muted focus:border-primary focus:outline-none"
        />
        <Button type="submit" disabled={!canSubmit} className="text-lg">
          {submitting ? 'Comprobando…' : 'Comprobar'}
        </Button>
      </form>

      {error && !submitting && <AnswerErrorAlert error={error} onRetry={() => onAnswer(text)} />}
    </Card>
  );
}

/** Frase en inglés con los `____` como un hueco subrayado. */
function SentenceWithBlank({ sentence }: { sentence: string }) {
  const parts = sentence.split(BLANK);
  return (
    <p
      lang="en"
      className="rounded-2xl border-l-4 border-primary/50 bg-background px-4 py-3 text-xl font-semibold"
    >
      {parts.map((part, index) => (
        <span key={index}>
          {part}
          {index < parts.length - 1 && (
            <span className="mx-1 inline-block min-w-16 border-b-4 border-dashed border-primary align-baseline">
              <span className="sr-only">(hueco)</span>
            </span>
          )}
        </span>
      ))}
    </p>
  );
}
