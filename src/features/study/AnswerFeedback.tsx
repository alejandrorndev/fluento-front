import type { ApiError } from '@/shared/api/api-error';
import { Button } from '@/shared/ui/Button';
import type { AnswerResultDto, ExerciseDto, ExerciseResultDto } from './api';
import { givenAnswerText } from './answer-text';
import {
  AnswerErrorAlert,
  FeedbackCard,
  FeedbackStatus,
  RetryBadge,
  SpokenSentence,
} from './parts';
import { SpeakButton } from '@/shared/speech/SpeakButton';
import { useFocusOnMount } from './use-focus-on-mount';

type FinishState = { onFinish: () => void; finishing: boolean; error: ApiError | null };

type AnswerFeedbackProps = {
  exercise: ExerciseDto;
  result: ExerciseResultDto;
  /** Racha de la sesión tras esta respuesta, para el aviso de bono. */
  streak: number;
  /** Totales del usuario tras esta respuesta; `null` si la corrección viene de recargar la sesión. */
  totals: AnswerResultDto['stats'] | null;
  onContinue: () => void;
  /** Si es el último ejercicio, en lugar de "Continuar" se ofrece "Terminar sesión". */
  finish: FinishState | null;
};

/** Corrección inmediata con puntos, la respuesta correcta y la frase completa. */
export function AnswerFeedback({
  exercise,
  result,
  streak,
  totals,
  onContinue,
  finish,
}: AnswerFeedbackProps) {
  const buttonRef = useFocusOnMount<HTMLButtonElement>();
  const { isCorrect, points, word } = result;

  return (
    <FeedbackCard isCorrect={isCorrect}>
      {exercise.isRetry && <RetryBadge />}

      <FeedbackStatus
        isCorrect={isCorrect}
        badges={
          isCorrect &&
          !exercise.isRetry && (
            <p className="flex flex-wrap gap-2">
              <span className="rounded-full bg-brand-warm-strong px-3 py-1 font-extrabold text-white shadow-[0_3px_0_0_rgb(0_0_0/0.2)] motion-safe:animate-float-up">
                +{points.base} <span aria-hidden="true">⭐</span>
                <span className="sr-only">puntos</span>
              </span>
              {points.streakBonus > 0 && (
                <span className="rounded-full bg-error px-3 py-1 font-extrabold text-on-primary shadow-[0_3px_0_0_rgb(0_0_0/0.2)] motion-safe:animate-float-up">
                  <span aria-hidden="true">🔥 </span>¡Racha x{streak}! +{points.streakBonus}
                </span>
              )}
            </p>
          )
        }
      >
        {!isCorrect && (
          <>
            <p className="text-lg">
              Respuesta correcta: <strong className="font-extrabold">{result.correctAnswer}</strong>
            </p>
            <p className="text-muted">
              Tu respuesta:{' '}
              <span className="line-through">{givenAnswerText(exercise, result.answerGiven)}</span>
            </p>
          </>
        )}
        {totals && (
          <p className="text-sm font-bold text-muted">
            Tu total:{' '}
            <span className="font-extrabold text-foreground">
              {totals.totalPoints} <span aria-hidden="true">⭐</span>
              <span className="sr-only">puntos</span>
            </span>{' '}
            · Nivel {totals.gameLevel}
          </p>
        )}
      </FeedbackStatus>

      <div className="flex flex-col gap-2">
        {/* Tras responder ya se puede oír el término (en Escribir era la respuesta). */}
        <div className="flex items-center gap-2">
          <p className="min-w-0 text-lg">
            <strong lang="en" className="text-xl font-extrabold">
              {word.term}
            </strong>{' '}
            <span className="text-muted">= {word.meaningEs}</span>
          </p>
          <SpeakButton text={word.term} size="sm" />
        </div>
        {/* Las palabras propias pueden no tener ejemplo. */}
        {word.exampleEn && <SpokenSentence sentence={word.exampleEn} term={word.term} />}
        {word.exampleEn && word.exampleEs && <p className="px-4 text-muted">{word.exampleEs}</p>}
      </div>

      {finish?.error && <AnswerErrorAlert error={finish.error} onRetry={finish.onFinish} />}

      {finish ? (
        <Button
          ref={buttonRef}
          onClick={finish.onFinish}
          disabled={finish.finishing}
          className="w-full text-lg sm:w-auto sm:self-end"
        >
          {finish.finishing ? 'Terminando…' : 'Terminar sesión'}
        </Button>
      ) : (
        <Button
          ref={buttonRef}
          onClick={onContinue}
          className="w-full text-lg sm:w-auto sm:self-end"
        >
          Continuar
        </Button>
      )}
    </FeedbackCard>
  );
}
