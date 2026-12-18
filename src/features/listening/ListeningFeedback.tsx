import { earnedLabel } from '@/features/dialogues/labels';
import { FeedbackCard } from '@/features/study/parts';
import { useFocusOnMount } from '@/features/study/use-focus-on-mount';
import { SpeakButton } from '@/shared/speech/SpeakButton';
import { Button } from '@/shared/ui/Button';
import type { ListeningAnswerResultDto, ListeningItemDto } from './api';

type ListeningFeedbackProps = {
  item: ListeningItemDto;
  /** Lo que se envió: id de la opción (`choose`) o texto escrito (`dictation`, vacío si no lo entendió). */
  answerGiven: string;
  result: ListeningAnswerResultDto;
  isLast: boolean;
  /** Completando la sesión tras el último ítem. */
  finishing?: boolean;
  onNext: () => void;
};

function verdict(result: ListeningAnswerResultDto) {
  if (result.skipped) return { icon: '👍', title: 'Sin problema' };
  if (result.correct && result.almost) return { icon: '👌', title: '¡Casi perfecto!' };
  if (result.correct) return { icon: '🎉', title: '¡Correcto!' };
  return { icon: '💪', title: 'No era eso' };
}

/**
 * Con "No lo entendí" (`skipped`) la corrección es neutra: sin rojo ni sacudida, solo lo que era y
 * 🐢 para oírlo otra vez en lento.
 *
 * Corrección: revela lo que sonó (con 🔊 para oírlo otra vez), los puntos y, en el dictado con
 * errata, la nota de `almost`. "Siguiente" (o "Ver resultado" en el último) recibe el foco.
 */
export function ListeningFeedback({
  item,
  answerGiven,
  result,
  isLast,
  finishing = false,
  onNext,
}: ListeningFeedbackProps) {
  const buttonRef = useFocusOnMount<HTMLButtonElement>();
  const { icon, title } = verdict(result);
  const given =
    item.type === 'choose'
      ? (item.options.find((option) => option.id === answerGiven)?.text ?? answerGiven)
      : answerGiven.trim();
  const expectedIsTerm = result.expected.toLowerCase() === result.term.toLowerCase();
  const skipped = result.skipped;
  const tone = skipped
    ? { box: 'bg-primary/10', text: 'text-primary' }
    : result.correct
      ? { box: 'bg-success/15', text: 'text-success-strong' }
      : { box: 'bg-error/10', text: 'text-error' };

  return (
    <FeedbackCard isCorrect={result.correct} neutral={skipped}>
      <div
        role="status"
        aria-label="Corrección"
        className={`flex flex-col gap-3 rounded-2xl p-4 ${tone.box}`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className={`text-2xl font-extrabold ${tone.text}`}>
            <span aria-hidden="true">{icon} </span>
            {title}
          </p>
          {result.pointsAwarded > 0 && (
            <span className="rounded-full bg-success-strong px-3 py-1 font-extrabold text-on-primary shadow-[0_3px_0_0_rgb(0_0_0/0.2)] motion-safe:animate-float-up">
              {earnedLabel(result.pointsAwarded)}
            </span>
          )}
        </div>

        <div className="flex items-center gap-3">
          <p className="min-w-0 flex-1 text-lg">
            <span className="font-bold text-muted">{result.correct ? 'Sonó: ' : 'Era: '}</span>
            <strong lang="en" className="text-xl font-extrabold break-words">
              {skipped ? `«${result.expected}»` : result.expected}
            </strong>
            {expectedIsTerm && <span className="text-muted"> = {result.meaningEs}</span>}
          </p>
          <SpeakButton text={result.expected} slow={skipped} size="sm" />
        </div>
        {/* En un dictado de frase, la palabra que se practicaba y su significado. */}
        {!expectedIsTerm && (
          <p className="text-muted">
            <span lang="en" className="font-bold text-foreground">
              {result.term}
            </span>{' '}
            = {result.meaningEs}
          </p>
        )}

        {result.almost && (
          <p className="rounded-xl bg-gold-fill/20 px-3 py-2 font-semibold">
            {result.feedbackEs ?? 'Tenías una pequeña errata, pero cuenta como correcta.'}
          </p>
        )}
        {!result.correct && result.feedbackEs && (
          <p className="font-semibold">{result.feedbackEs}</p>
        )}

        {!skipped && (!result.correct || result.almost) && (
          <p className="text-muted">
            {given === '' ? (
              'No escribiste nada esta vez.'
            ) : (
              <>
                {item.type === 'choose' ? 'Elegiste: ' : 'Escribiste: '}
                <span lang="en" className={result.correct ? 'font-semibold' : 'line-through'}>
                  {given}
                </span>
              </>
            )}
          </p>
        )}
      </div>

      <Button
        ref={buttonRef}
        onClick={onNext}
        disabled={finishing}
        className="w-full text-lg sm:w-auto sm:self-end"
      >
        {finishing ? 'Calculando…' : isLast ? 'Ver resultado' : 'Siguiente'}
      </Button>
    </FeedbackCard>
  );
}
