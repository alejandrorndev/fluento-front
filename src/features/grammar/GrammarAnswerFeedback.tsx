import { AnswerErrorAlert, FeedbackCard, FeedbackStatus } from '@/features/study/parts';
import { useFocusOnMount } from '@/features/study/use-focus-on-mount';
import type { ApiError } from '@/shared/api/api-error';
import { Button } from '@/shared/ui/Button';
import type { GrammarExerciseDto, GrammarExerciseResultDto } from './api';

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

/** Corrección inmediata de un ejercicio de gramática: ya guardado y con sus puntos sumados. */
export function GrammarAnswerFeedback({
  exercise,
  result,
  pointsAwarded,
  onNext,
  finish,
}: GrammarAnswerFeedbackProps) {
  const buttonRef = useFocusOnMount<HTMLButtonElement>();
  const { correct } = result;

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
          <p lang="en" className="text-lg font-bold break-words">
            {result.answerGiven}
          </p>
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
