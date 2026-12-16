import { useReducer, useRef, useState } from 'react';
import { AnswerErrorAlert } from '@/features/study/parts';
import { useFocusOnMount } from '@/features/study/use-focus-on-mount';
import type { ApiError } from '@/shared/api/api-error';
import { useSound } from '@/shared/sound';
import { StoryErrorCode, type StoryDetailDto, type StoryRunDto } from './api';
import { useAnswerStoryQuestion, useDecideStory } from './queries';
import {
  canDecide,
  createReaderState,
  isQuestionPending,
  readerReducer,
  type ReaderState,
} from './reader-state';
import { StoryEnding } from './StoryEnding';
import { StoryQuestion } from './StoryQuestion';
import { StoryText } from './StoryText';

type StoryReaderProps = {
  story: StoryDetailDto;
  run: StoryRunDto;
  /** La lectura viene de `?run=` al cargar la página (no de "Empezar a leer"). */
  resumed: boolean;
  rereading: boolean;
  onReread: () => void;
  /** La lectura ya había terminado (409): la página muestra el aviso. */
  onRunFinished: () => void;
  /** El servidor no estaba en el mismo punto (400): la página vuelve a pedir la lectura. */
  onOutOfSync: (error: ApiError) => void;
};

const isRunFinished = (error: ApiError) => error.code === StoryErrorCode.RunFinished;

/**
 * La lectura: el nodo actual (párrafos con glosario), su pregunta y su decisión, que se habilita al
 * responder. Cada nodo nuevo entra con una transición (si se permiten animaciones) y recibe el foco
 * en su título. Al llegar a un final se muestra su pantalla.
 */
export function StoryReader({
  story,
  run,
  resumed,
  rereading,
  onReread,
  onRunFinished,
  onOutOfSync,
}: StoryReaderProps) {
  const [state, dispatch] = useReducer(readerReducer, undefined, () =>
    createReaderState(run, resumed),
  );
  const answer = useAnswerStoryQuestion(run.id);
  const decide = useDecideStory(run.id);
  const [lastAnswer, setLastAnswer] = useState<string | null>(null);
  const [lastDecision, setLastDecision] = useState<string | null>(null);
  const play = useSound();
  /** Preguntas acertadas seguidas en esta lectura (sube el tono de `correct`). */
  const combo = useRef(0);

  const submitAnswer = (optionId: string) => {
    if (answer.isPending || !isQuestionPending(state)) return;
    setLastAnswer(optionId);
    answer.mutate(optionId, {
      onSuccess: (result) => {
        // Suena con la corrección de la pregunta de comprensión.
        if (result.correct) {
          combo.current += 1;
          play('correct', { combo: combo.current });
        } else {
          combo.current = 0;
          play('incorrect');
        }
        dispatch({ type: 'answered', optionId, result });
      },
      onError: (error) => {
        if (error.code === StoryErrorCode.AlreadyAnswered) dispatch({ type: 'already-answered' });
        else if (isRunFinished(error)) onRunFinished();
        else if (error.statusCode === 400) onOutOfSync(error);
      },
    });
  };

  const submitDecision = (optionId: string) => {
    if (decide.isPending || !canDecide(state)) return;
    setLastDecision(optionId);
    decide.mutate(optionId, {
      onSuccess: (result) => {
        // Al llegar a un final: solo `complete`. Las decisiones no son aciertos ni errores (cada
        // camino da un final válido), así que no hay `perfect`.
        if (result.finished || result.node.ending) play('complete');
        dispatch({ type: 'decided', result });
        answer.reset();
        decide.reset();
      },
      onError: (error) => {
        if (isRunFinished(error)) onRunFinished();
        else if (error.statusCode === 400) onOutOfSync(error);
      },
    });
  };

  const handled = (error: ApiError | null) =>
    error !== null &&
    (error.code === StoryErrorCode.AlreadyAnswered ||
      isRunFinished(error) ||
      error.statusCode === 400);
  const answerError = answer.error && !handled(answer.error) ? answer.error : null;
  const decideError = decide.error && !handled(decide.error) ? decide.error : null;

  const { node } = state;
  return (
    <div className="flex flex-col gap-8">
      <article
        key={state.step}
        aria-labelledby="story-node-title"
        className="flex flex-col gap-6 motion-safe:animate-page-in"
      >
        <NodeHeading state={state} />
        <StoryText paragraphs={node.paragraphsEn} cefrLevel={story.cefrLevel} />

        {node.question && !state.ending && (
          <StoryQuestion
            question={node.question}
            answer={state.answer}
            pendingOptionId={answer.isPending ? lastAnswer : null}
            onAnswer={submitAnswer}
          />
        )}
        {answerError && !answer.isPending && lastAnswer && (
          <AnswerErrorAlert error={answerError} onRetry={() => submitAnswer(lastAnswer)} />
        )}

        {node.decision && !state.ending && (
          <StoryDecision
            state={state}
            pendingOptionId={decide.isPending ? lastDecision : null}
            onDecide={submitDecision}
          />
        )}
        {decideError && !decide.isPending && lastDecision && (
          <AnswerErrorAlert error={decideError} onRetry={() => submitDecision(lastDecision)} />
        )}
      </article>

      {state.ending && node.ending && (
        <StoryEnding
          ending={node.ending}
          result={state.ending}
          story={story}
          rereading={rereading}
          onReread={onReread}
        />
      )}
    </div>
  );
}

/** Título de cada nodo: recibe el foco al entrar (salvo en el final, que lo da a su pantalla). */
function NodeHeading({ state }: { state: ReaderState }) {
  const ref = useFocusOnMount<HTMLHeadingElement>();
  const isEnding = state.node.ending !== null;
  const title = isEnding
    ? 'El desenlace'
    : state.step > 0
      ? 'Lo que pasa después'
      : state.resumed
        ? 'Donde lo dejaste'
        : 'Comienza la historia';
  return (
    <h2
      id="story-node-title"
      ref={isEnding ? undefined : ref}
      tabIndex={-1}
      className="flex items-center gap-3 text-sm font-extrabold tracking-wide text-muted uppercase outline-none"
    >
      <span aria-hidden="true" className="h-0.5 w-6 rounded-full bg-brand-warm" />
      {title}
    </h2>
  );
}

type StoryDecisionProps = {
  state: ReaderState;
  pendingOptionId: string | null;
  onDecide: (optionId: string) => void;
};

/** La decisión: 2 o 3 botones, bloqueados hasta responder la pregunta del nodo. */
function StoryDecision({ state, pendingOptionId, onDecide }: StoryDecisionProps) {
  const decision = state.node.decision!;
  const locked = isQuestionPending(state);
  const busy = pendingOptionId !== null;
  return (
    <section
      aria-labelledby="story-decision-title"
      className={`flex flex-col gap-4 rounded-3xl border-2 p-4 transition-colors motion-reduce:transition-none sm:p-5 ${
        locked ? 'border-dashed border-border bg-background' : 'border-primary/50 bg-primary/5'
      }`}
    >
      <div className="flex flex-col gap-1">
        <p className="text-sm font-extrabold tracking-wide text-primary uppercase">
          <span aria-hidden="true">🧭 </span>Tu decisión
        </p>
        <h3
          id="story-decision-title"
          lang="en"
          className="text-xl leading-snug font-extrabold break-words"
        >
          {decision.promptEn}
        </h3>
      </div>
      {locked && (
        <p id="story-decision-hint" className="font-semibold text-muted">
          <span aria-hidden="true">🔒 </span>Responde la pregunta para poder decidir.
        </p>
      )}
      <div role="group" aria-labelledby="story-decision-title" className="flex flex-col gap-3">
        {decision.options.map((option) => {
          const isPending = pendingOptionId === option.id;
          return (
            <button
              key={option.id}
              type="button"
              disabled={locked || busy}
              aria-describedby={locked ? 'story-decision-hint' : undefined}
              aria-busy={isPending}
              onClick={() => onDecide(option.id)}
              className={`flex min-h-14 items-center gap-3 rounded-2xl border-2 px-4 py-3 text-left text-lg font-bold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed motion-reduce:transition-none ${
                locked
                  ? 'border-border bg-surface text-muted opacity-70'
                  : isPending
                    ? 'border-primary bg-primary text-on-primary'
                    : 'border-primary/40 bg-surface shadow-[0_4px_0_0_var(--border)] hover:-translate-y-0.5 hover:border-primary active:translate-y-0.5 active:shadow-none disabled:hover:translate-y-0 motion-reduce:hover:translate-y-0'
              }`}
            >
              <span aria-hidden="true" className="text-xl">
                {isPending ? '⏳' : '➜'}
              </span>
              <span lang="en" className="min-w-0 break-words">
                {option.textEn}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
