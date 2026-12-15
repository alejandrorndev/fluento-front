import { useEffect, useRef } from 'react';
import type { StoryQuestionDto } from './api';
import { earnedLabel } from '@/features/dialogues/labels';
import type { QuestionAnswer, QuestionFeedback } from './reader-state';

type StoryQuestionProps = {
  question: StoryQuestionDto;
  answer: QuestionAnswer | null;
  /** Opción enviada y aún sin respuesta del servidor. */
  pendingOptionId: string | null;
  onAnswer: (optionId: string) => void;
};

/** Las teclas no eligen mientras se escribe o se usa la ventanita del glosario. */
function ignoresShortcuts(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable ||
      ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) ||
      target.closest('[role="dialog"]') !== null)
  );
}

/**
 * Pregunta de comprensión: 4 opciones grandes (teclas 1–4) y, al responder, la corrección con la
 * explicación. La corrección se anuncia en una región viva que existe desde el principio.
 */
export function StoryQuestion({ question, answer, pendingOptionId, onAnswer }: StoryQuestionProps) {
  const answered = answer !== null;
  const locked = answered || pendingOptionId !== null;
  const result = answer?.status === 'answered' ? answer.result : null;

  const onAnswerRef = useRef(onAnswer);
  useEffect(() => {
    onAnswerRef.current = onAnswer;
  });
  const { options } = question;
  useEffect(() => {
    if (locked) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.altKey || event.ctrlKey || event.metaKey || ignoresShortcuts(event.target)) return;
      const index = Number(event.key) - 1;
      const option = Number.isInteger(index) ? options[index] : undefined;
      if (!option) return;
      event.preventDefault();
      onAnswerRef.current(option.id);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [options, locked]);

  const optionState = (optionId: string) => {
    if (!result || answer?.status !== 'answered') return 'idle';
    if (optionId === result.correctOptionId) return 'correct';
    if (optionId === answer.optionId) return 'wrong';
    return 'dim';
  };

  return (
    <section
      aria-labelledby="story-question-title"
      className="flex flex-col gap-4 rounded-3xl border-2 border-border bg-surface p-4 shadow-sm sm:p-5"
    >
      <div className="flex flex-col gap-1">
        <p className="text-sm font-extrabold tracking-wide text-primary uppercase">
          <span aria-hidden="true">🤔 </span>Pregunta
        </p>
        <h3
          id="story-question-title"
          lang="en"
          className="text-xl leading-snug font-extrabold break-words"
        >
          {question.promptEn}
        </h3>
      </div>

      <div
        role="group"
        aria-labelledby="story-question-title"
        className="grid gap-3 sm:grid-cols-2"
      >
        {options.map((option, index) => {
          const state = optionState(option.id);
          const isPending = pendingOptionId === option.id;
          return (
            <button
              key={option.id}
              type="button"
              aria-keyshortcuts={String(index + 1)}
              aria-pressed={
                answer?.status === 'answered' ? answer.optionId === option.id : undefined
              }
              aria-busy={isPending}
              disabled={locked}
              onClick={() => onAnswer(option.id)}
              className={`flex min-h-16 min-w-0 items-center gap-3 rounded-2xl border-2 px-4 py-3 text-left text-lg font-bold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary motion-reduce:transition-none ${
                state === 'correct'
                  ? 'border-success bg-success/10'
                  : state === 'wrong'
                    ? 'border-error bg-error/10'
                    : state === 'dim'
                      ? 'border-border bg-background opacity-60'
                      : isPending
                        ? 'border-primary bg-primary/15'
                        : 'border-border bg-surface shadow-[0_4px_0_0_var(--border)] hover:-translate-y-0.5 hover:border-primary active:translate-y-0.5 active:shadow-none disabled:cursor-wait disabled:hover:translate-y-0 motion-reduce:hover:translate-y-0'
              }`}
            >
              <kbd
                aria-hidden="true"
                className={`grid size-8 shrink-0 place-items-center rounded-lg border-2 font-sans text-sm ${
                  state === 'correct'
                    ? 'border-success bg-success text-white'
                    : state === 'wrong'
                      ? 'border-error bg-error text-white'
                      : 'border-border bg-background text-muted'
                }`}
              >
                {state === 'correct' ? '✓' : state === 'wrong' ? '✗' : index + 1}
              </kbd>
              <span className="sr-only">Opción {index + 1}: </span>
              <span lang="en" className="min-w-0 break-words">
                {option.text}
              </span>
              {state === 'correct' && <span className="sr-only"> (correcta)</span>}
              {state === 'wrong' && <span className="sr-only"> (tu respuesta)</span>}
            </button>
          );
        })}
      </div>
      {!answered && (
        <p className="hidden text-sm text-muted sm:block">
          Consejo: responde con las teclas 1 a 4. Toca las palabras subrayadas para ver su
          traducción.
        </p>
      )}

      <div role="status" aria-label="Corrección">
        {result && <Feedback result={result} />}
        {answer?.status === 'already' && (
          <p className="rounded-2xl border-2 border-primary/30 bg-primary/5 p-4 font-semibold">
            <span aria-hidden="true">📌 </span>Ya habías respondido esta pregunta. Sigue con la
            decisión.
          </p>
        )}
      </div>
    </section>
  );
}

function Feedback({ result }: { result: QuestionFeedback }) {
  return (
    <div
      className={`flex flex-col gap-2 rounded-2xl border-2 p-4 ${
        result.correct
          ? 'border-success/60 bg-success/10 motion-safe:animate-pop'
          : 'border-error/50 bg-error/10 motion-safe:animate-shake'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p
          className={`text-xl font-extrabold ${result.correct ? 'text-success-strong' : 'text-error'}`}
        >
          <span aria-hidden="true">{result.correct ? '✅ ' : '❌ '}</span>
          {result.correct ? '¡Correcto!' : 'No es correcto'}
        </p>
        <span className="rounded-full bg-surface px-3 py-0.5 text-sm font-extrabold ring-2 ring-border">
          {earnedLabel(result.pointsAwarded)}
        </span>
      </div>
      {!result.correct && (
        <p className="break-words">
          <span className="font-bold text-muted">Respuesta correcta: </span>
          <span lang="en" className="font-extrabold text-success-strong">
            {result.correctAnswer}
          </span>
        </p>
      )}
      <p className="break-words">{result.explanationEs}</p>
    </div>
  );
}
