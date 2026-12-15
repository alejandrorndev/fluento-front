import { givenAnswerText } from '@/features/study/answer-text';
import { FeedbackCard, FeedbackStatus } from '@/features/study/parts';
import { useFocusOnMount } from '@/features/study/use-focus-on-mount';
import { SpeakButton } from '@/shared/speech/SpeakButton';
import { Button } from '@/shared/ui/Button';
import type { SurvivalAnswerResultDto, SurvivalExerciseDto } from './api';

type SurvivalFeedbackProps = {
  exercise: SurvivalExerciseDto;
  /** Lo que se envió: id de la opción o texto escrito. */
  answerGiven: string;
  result: SurvivalAnswerResultDto;
  onNext: () => void;
};

const livesLeft = (lives: number) =>
  lives === 0
    ? '¡Te quedaste sin vidas!'
    : lives === 1
      ? 'Te queda 1 vida.'
      : `Te quedan ${lives} vidas.`;

/** Corrección como la de la sesión: acierto o vida perdida, la respuesta correcta y "Siguiente". */
export function SurvivalFeedback({ exercise, answerGiven, result, onNext }: SurvivalFeedbackProps) {
  const buttonRef = useFocusOnMount<HTMLButtonElement>();
  const { correct, correctAnswer } = result;
  // En `write` la respuesta esperada puede ser una forma conjugada ("postponed"): se muestra tal cual.
  const expected = exercise.type === 'write' ? correctAnswer.text : correctAnswer.term;
  const showsTerm = expected.toLowerCase() === correctAnswer.term.toLowerCase();

  return (
    <FeedbackCard isCorrect={correct}>
      <FeedbackStatus
        isCorrect={correct}
        badges={
          correct ? (
            <span className="rounded-full bg-success-strong px-3 py-1 font-extrabold text-on-primary shadow-[0_3px_0_0_rgb(0_0_0/0.2)] motion-safe:animate-float-up">
              +1 <span aria-hidden="true">🎯</span>
              <span className="sr-only">acierto</span>
            </span>
          ) : (
            <span className="rounded-full bg-error px-3 py-1 font-extrabold text-on-primary shadow-[0_3px_0_0_rgb(0_0_0/0.2)] motion-safe:animate-float-up">
              −1 <span aria-hidden="true">💔</span>
              <span className="sr-only">vida</span>
            </span>
          )
        }
      >
        {!correct && (
          <>
            <div className="flex items-center gap-2">
              <p className="min-w-0 text-lg">
                Respuesta correcta:{' '}
                <strong lang="en" className="font-extrabold">
                  {expected}
                </strong>{' '}
                {showsTerm
                  ? `= ${correctAnswer.meaningEs}`
                  : `(${correctAnswer.term} = ${correctAnswer.meaningEs})`}
              </p>
              {/* Ya se respondió: oír la respuesta no regala nada. */}
              <SpeakButton text={expected} size="sm" />
            </div>
            <p className="text-muted">
              Tu respuesta:{' '}
              <span className="line-through">{givenAnswerText(exercise, answerGiven)}</span>
            </p>
            <p className="font-bold">{livesLeft(result.lives)}</p>
          </>
        )}
      </FeedbackStatus>

      {correct && (
        <div className="flex items-center gap-2">
          <p className="min-w-0 text-lg">
            <strong lang="en" className="text-xl font-extrabold">
              {correctAnswer.term}
            </strong>{' '}
            <span className="text-muted">= {correctAnswer.meaningEs}</span>
          </p>
          <SpeakButton text={correctAnswer.term} size="sm" />
        </div>
      )}

      <Button ref={buttonRef} onClick={onNext} className="w-full text-lg sm:w-auto sm:self-end">
        {result.finished ? 'Ver resultado' : 'Siguiente'}
      </Button>
    </FeedbackCard>
  );
}
