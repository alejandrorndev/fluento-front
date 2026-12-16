import { AnswerErrorAlert, FeedbackCard, FeedbackStatus } from '@/features/study/parts';
import { useFocusOnMount } from '@/features/study/use-focus-on-mount';
import type { ApiError } from '@/shared/api/api-error';
import { Button } from '@/shared/ui/Button';
import type { GrammarExerciseDto, GrammarExerciseResultDto } from './api';
import { hasBlank, splitAtBlank } from './marked-text';

type FinishState = { onFinish: () => void; finishing: boolean; error: ApiError | null };

type GrammarAnswerFeedbackProps = {
  exercise: GrammarExerciseDto;
  result: GrammarExerciseResultDto;
  /** Puntos que sumó esta respuesta; `null` si se retomó (ya estaban sumados antes). */
  pointsAwarded: number | null;
  onNext: () => void;
  /** Con todo respondido, en lugar de "Siguiente" se ofrece "Ver resultado". */
  finish: FinishState | null;
};

type CompletedSentenceProps = {
  /** Frase del ejercicio `choice`, con su hueco `___`. */
  prompt: string;
  /** Lo que va en el hueco (resaltado como la opción elegida en el ejercicio). */
  answer: string;
  translationEs: string | null | undefined;
};

/** Frase completa en inglés con la respuesta en el hueco y, si la hay, su traducción. */
function CompletedSentence({ prompt, answer, translationEs }: CompletedSentenceProps) {
  const [before, after] = splitAtBlank(prompt);
  return (
    <div className="flex flex-col gap-1">
      <p lang="en" className="text-lg font-bold break-words">
        {before}
        <mark className="rounded-md border-b-4 border-primary bg-primary/15 px-1 text-primary">
          {answer}
        </mark>
        {after}
      </p>
      {translationEs && (
        <p className="break-words text-muted">
          <span className="font-bold">Traducción:</span> <em>{translationEs}</em>
        </p>
      )}
    </div>
  );
}

/**
 * Corrección inmediata de un ejercicio de gramática: ya guardado y con sus puntos sumados. En
 * `choice`, la frase completa (con la respuesta correcta) y su traducción van dentro del veredicto
 * (`role="status"`), así se anuncian juntos.
 */
export function GrammarAnswerFeedback({
  exercise,
  result,
  pointsAwarded,
  onNext,
  finish,
}: GrammarAnswerFeedbackProps) {
  const buttonRef = useFocusOnMount<HTMLButtonElement>();
  const { correct } = result;
  /** En `choice` con hueco, la frase se completa con la respuesta correcta (dada o no). */
  const sentence =
    exercise.type === 'choice' && hasBlank(exercise.promptEn) ? exercise.promptEn : null;

  return (
    <FeedbackCard isCorrect={correct}>
      <p
        lang={exercise.type === 'choice' ? 'en' : undefined}
        className="text-lg font-bold break-words"
      >
        {exercise.type === 'choice' ? exercise.promptEn : exercise.promptEs}
      </p>
      <FeedbackStatus
        isCorrect={correct}
        badges={
          pointsAwarded !== null &&
          pointsAwarded > 0 && (
            <span className="rounded-full bg-brand-warm-strong px-3 py-1 font-extrabold text-white shadow-[0_3px_0_0_rgb(0_0_0/0.2)] motion-safe:animate-float-up">
              +{pointsAwarded} <span aria-hidden="true">⭐</span>
              <span className="sr-only">puntos ganados</span>
            </span>
          )
        }
      >
        {correct ? (
          sentence ? (
            <CompletedSentence
              prompt={sentence}
              answer={result.answerGiven}
              translationEs={result.translationEs}
            />
          ) : (
            <p lang="en" className="text-lg font-bold break-words">
              {result.answerGiven}
            </p>
          )
        ) : (
          <>
            <p className="text-lg break-words">
              Respuesta correcta:{' '}
              <strong lang="en" className="font-extrabold">
                {result.correctAnswer}
              </strong>
            </p>
            <p className="break-words text-muted">
              Tu respuesta:{' '}
              <span lang="en" className="line-through">
                {result.answerGiven || '—'}
              </span>
            </p>
            {sentence && (
              <CompletedSentence
                prompt={sentence}
                answer={result.correctAnswer}
                translationEs={result.translationEs}
              />
            )}
          </>
        )}
      </FeedbackStatus>
      {result.explanationEs && (
        <p>
          <span aria-hidden="true">💡 </span>
          {result.explanationEs}
        </p>
      )}

      {finish?.error && <AnswerErrorAlert error={finish.error} onRetry={finish.onFinish} />}

      {finish ? (
        <Button
          ref={buttonRef}
          onClick={finish.onFinish}
          disabled={finish.finishing}
          className="w-full text-lg sm:w-auto sm:self-end"
        >
          {finish.finishing ? 'Terminando…' : 'Ver resultado'}
        </Button>
      ) : (
        <Button ref={buttonRef} onClick={onNext} className="w-full text-lg sm:w-auto sm:self-end">
          Siguiente
        </Button>
      )}
    </FeedbackCard>
  );
}
