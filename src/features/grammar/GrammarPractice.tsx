import { useRef, useState } from 'react';
import { AnswerErrorAlert } from '@/features/study/parts';
import type { ApiError } from '@/shared/api/api-error';
import { Button } from '@/shared/ui/Button';
import type { GrammarAttemptDto, GrammarExerciseDto } from './api';
import { GrammarChoiceExercise } from './GrammarChoiceExercise';
import { GrammarOrderExercise } from './GrammarOrderExercise';
import type { LocalAnswer, LocalAnswers } from './practice-state';

type GrammarPracticeProps = {
  attempt: GrammarAttemptDto;
  submitting: boolean;
  error: ApiError | null;
  /** Se llama al terminar el último ejercicio con todas las respuestas. */
  onFinish: (answers: LocalAnswers) => void;
};

function isComplete(exercise: GrammarExerciseDto, answer: LocalAnswer | undefined): boolean {
  if (!answer) return false;
  if (exercise.type === 'choice') return 'optionId' in answer;
  return 'wordIds' in answer && answer.wordIds.length === exercise.words.length;
}

/**
 * Práctica: un ejercicio a la vez con barra de progreso. Las respuestas se guardan aquí y se envían
 * juntas al terminar; no hay corrección hasta el resultado. "Anterior" deja revisar las ya dadas.
 */
export function GrammarPractice({ attempt, submitting, error, onFinish }: GrammarPracticeProps) {
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<LocalAnswers>({});
  const nextRef = useRef<HTMLButtonElement>(null);
  const { exercises } = attempt;
  const exercise = exercises[index];
  if (!exercise) return null;

  const total = exercises.length;
  const answer = answers[exercise.exerciseId];
  const complete = isComplete(exercise, answer);
  const isLast = index === total - 1;
  const answered = exercises.filter((item) => isComplete(item, answers[item.exerciseId])).length;
  const percent = total > 0 ? Math.round((answered / total) * 100) : 0;

  const setAnswer = (value: LocalAnswer) =>
    setAnswers((current) => ({ ...current, [exercise.exerciseId]: value }));

  const next = () => {
    if (!complete || submitting) return;
    if (isLast) onFinish(answers);
    else setIndex(index + 1);
  };

  const footer = (
    <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
      {index > 0 ? (
        <Button variant="secondary" disabled={submitting} onClick={() => setIndex(index - 1)}>
          <span aria-hidden="true">←</span> Anterior
        </Button>
      ) : (
        <span />
      )}
      <Button
        ref={nextRef}
        data-primary-action
        disabled={!complete || submitting}
        onClick={next}
        className="text-lg"
      >
        {submitting ? 'Corrigiendo…' : isLast ? 'Terminar y ver resultado' : 'Siguiente'}
      </Button>
    </div>
  );

  return (
    <section aria-label="Práctica" className="flex flex-col gap-6">
      <div className="flex flex-col gap-3">
        <p className="font-bold text-muted">
          Ejercicio{' '}
          <span className="font-extrabold text-foreground">
            {index + 1} de {total}
          </span>
        </p>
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
            className="h-full rounded-full bg-brand-cool shadow-[inset_0_-4px_0_0_rgb(0_0_0/0.15)] transition-[width] duration-500 motion-reduce:transition-none"
            style={{ width: `${percent}%` }}
          />
        </div>
      </div>

      {exercise.type === 'choice' ? (
        <GrammarChoiceExercise
          key={exercise.exerciseId}
          exercise={exercise}
          selected={answer && 'optionId' in answer ? answer.optionId : null}
          onSelect={(optionId) => {
            setAnswer({ optionId });
            // Tras elegir, Enter sigue: el foco pasa a "Siguiente" (ya activo en el próximo render).
            requestAnimationFrame(() => nextRef.current?.focus());
          }}
          footer={footer}
        />
      ) : (
        <GrammarOrderExercise
          key={exercise.exerciseId}
          exercise={exercise}
          placed={answer && 'wordIds' in answer ? answer.wordIds : []}
          onChange={(wordIds) => setAnswer({ wordIds })}
          footer={footer}
        />
      )}

      {error && !submitting && <AnswerErrorAlert error={error} onRetry={() => onFinish(answers)} />}
    </section>
  );
}
