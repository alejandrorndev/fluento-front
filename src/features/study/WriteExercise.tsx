import { useState, type FormEvent } from 'react';
import type { ApiError } from '@/shared/api/api-error';
import { Button } from '@/shared/ui/Button';
import { Card } from '@/shared/ui/Card';
import type { WriteExerciseDto } from './api';
import { AnswerErrorAlert, RetryBadge, WordTags } from './parts';
import { useFocusOnMount } from './use-focus-on-mount';

const BLANK = '____';

type WriteExerciseProps = {
  exercise: WriteExerciseDto;
  submitting: boolean;
  error: ApiError | null;
  onAnswer: (text: string) => void;
};

/** Escritura: frase con un hueco y el significado como pista. "Comprobar" también con Enter. */
export function WriteExercise({ exercise, submitting, error, onAnswer }: WriteExerciseProps) {
  const [text, setText] = useState('');
  const inputRef = useFocusOnMount<HTMLInputElement>();
  const inputId = `answer-${exercise.exerciseId}`;
  const canSubmit = text.trim() !== '' && !submitting;

  const submit = (event?: FormEvent) => {
    event?.preventDefault();
    if (canSubmit) onAnswer(text);
  };

  const parts = exercise.prompt.exampleEnWithBlank.split(BLANK);

  return (
    <Card role="region" aria-label="Escribe la palabra" className="flex flex-col gap-4">
      {exercise.isRetry && <RetryBadge />}
      <p className="font-bold text-muted">Completa la frase</p>
      <WordTags partOfSpeech={exercise.word.partOfSpeech} cefrLevel={exercise.word.cefrLevel} />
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
      <p className="text-lg">
        <span className="font-bold text-muted">Pista: </span>
        <span className="font-bold text-primary">{exercise.prompt.meaningEs}</span>
      </p>

      <form onSubmit={submit} className="flex flex-col gap-3 sm:flex-row">
        <label htmlFor={inputId} className="sr-only">
          Palabra que falta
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
