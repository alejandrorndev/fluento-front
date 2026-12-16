import { useRef, useState } from 'react';
import { AnswerErrorAlert } from '@/features/study/parts';
import type { ApiError } from '@/shared/api/api-error';
import { useSound } from '@/shared/sound';
import { Button } from '@/shared/ui/Button';
import { tipsUnlocked } from '@/features/study/hints';
import {
  GrammarErrorCode,
  type GrammarAttemptDto,
  type GrammarExerciseResultDto,
  type GrammarLessonDto,
} from './api';
import { GrammarAnswerFeedback } from './GrammarAnswerFeedback';
import { GrammarChoiceExercise } from './GrammarChoiceExercise';
import { grammarTipFor } from './grammar-tip';
import { GrammarOrderExercise } from './GrammarOrderExercise';
import { GrammarTipBox } from './GrammarTip';
import {
  isAnswerComplete,
  resultsById,
  resumeIndex,
  toAnswerBody,
  type LocalAnswer,
} from './practice-state';
import { useAnswerGrammarExercise } from './queries';

type GrammarPracticeProps = {
  /** Intento nuevo o retomado: lo ya respondido (`results`) no se vuelve a preguntar. */
  attempt: GrammarAttemptDto;
  /** La lección, de la que sale la pista tras varios fallos (`undefined` si aún no está). */
  lesson?: GrammarLessonDto;
  /** "Ver resultado": termina el intento con las respuestas guardadas. */
  onFinish: () => void;
  finishing: boolean;
  finishError: ApiError | null;
  /** El intento ya se terminó en otra pestaña. */
  onSubmittedElsewhere: () => void;
  /** Este ejercicio ya se había respondido (otra pestaña): hay que volver a traer el intento. */
  onReload: () => void;
};

/**
 * Práctica (corte 5.1): un ejercicio a la vez. Cada respuesta se comprueba y se guarda al momento,
 * con su corrección y sus puntos ya sumados; al terminar el último, "Ver resultado" cierra el
 * intento. Si se sale a medias, "Continuar" retoma donde quedó.
 *
 * Sonido al aparecer cada corrección: `correct` con el combo de aciertos seguidos de esta práctica
 * (empieza en 0 al montarla, también al retomar) o `incorrect`, que lo reinicia.
 */
export function GrammarPractice({
  attempt,
  lesson,
  onFinish,
  finishing,
  finishError,
  onSubmittedElsewhere,
  onReload,
}: GrammarPracticeProps) {
  const { exercises } = attempt;
  const [results, setResults] = useState<Record<string, GrammarExerciseResultDto>>(() =>
    resultsById(attempt.results ?? []),
  );
  const [index, setIndex] = useState(() => resumeIndex(exercises, results));
  const [points, setPoints] = useState(attempt.attemptPoints ?? 0);
  /** Puntos de cada respuesta dada en esta visita (las retomadas no los traen). */
  const [awarded, setAwarded] = useState<Record<string, number>>({});
  const [draft, setDraft] = useState<LocalAnswer | undefined>();
  const checkRef = useRef<HTMLButtonElement>(null);
  /** Aciertos seguidos en esta práctica, para el tono de `correct`. */
  const comboRef = useRef(0);
  const play = useSound();
  const answer = useAnswerGrammarExercise();

  const exercise = exercises[index];
  if (!exercise) return null;

  const total = exercises.length;
  const answeredCount = exercises.filter((item) => item.exerciseId in results).length;
  const allAnswered = answeredCount === total;
  const percent = total > 0 ? Math.round((answeredCount / total) * 100) : 0;
  const result = results[exercise.exerciseId];
  const complete = isAnswerComplete(exercise, draft);
  // Los fallos salen de las respuestas guardadas: al retomar cuentan también los ya registrados.
  const mistakes = Object.values(results).filter((saved) => !saved.correct).length;
  const tip = lesson && tipsUnlocked(mistakes) ? grammarTipFor(lesson, index) : null;
  const tipBox = tip ? <GrammarTipBox tip={tip} /> : null;

  const check = () => {
    if (!draft || !complete || answer.isPending) return;
    answer.mutate(
      { attemptId: attempt.id, body: toAnswerBody(exercise.exerciseId, draft) },
      {
        onSuccess: (response) => {
          setResults((current) => ({ ...current, [exercise.exerciseId]: response.result }));
          setAwarded((current) => ({ ...current, [exercise.exerciseId]: response.pointsAwarded }));
          setPoints(response.attemptPoints);
          if (response.result.correct) {
            comboRef.current += 1;
            play('correct', { combo: comboRef.current });
          } else {
            comboRef.current = 0;
            play('incorrect');
          }
        },
        onError: (error) => {
          if (error.code === GrammarErrorCode.AttemptSubmitted) onSubmittedElsewhere();
          else if (error.code === GrammarErrorCode.ExerciseAlreadyAnswered) onReload();
        },
      },
    );
  };

  const next = () => {
    answer.reset();
    setDraft(undefined);
    setIndex(resumeIndex(exercises, results));
  };

  const footer = (
    <div className="flex flex-col gap-3 sm:flex-row sm:justify-end">
      <Button
        ref={checkRef}
        data-primary-action
        disabled={!complete || answer.isPending}
        onClick={check}
        className="text-lg"
      >
        {answer.isPending ? 'Comprobando…' : 'Comprobar'}
      </Button>
    </div>
  );

  const answerError =
    answer.error &&
    answer.error.code !== GrammarErrorCode.AttemptSubmitted &&
    answer.error.code !== GrammarErrorCode.ExerciseAlreadyAnswered
      ? answer.error
      : null;

  return (
    <section aria-label="Práctica" className="flex flex-col gap-6">
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="font-bold text-muted">
            Ejercicio{' '}
            <span className="font-extrabold text-foreground">
              {index + 1} de {total}
            </span>
          </p>
          <p className="rounded-full bg-gold-fill/15 px-3 py-1 font-extrabold">
            <span aria-hidden="true">⭐ </span>
            {points} <span className="font-bold text-muted">ganados</span>
            <span className="sr-only"> puntos en este intento</span>
          </p>
        </div>
        <div
          role="progressbar"
          aria-label="Ejercicios respondidos"
          aria-valuemin={0}
          aria-valuemax={total}
          aria-valuenow={answeredCount}
          aria-valuetext={`${answeredCount} de ${total}`}
          className="h-4 overflow-hidden rounded-full bg-border"
        >
          <div
            className="h-full rounded-full bg-brand-cool shadow-[inset_0_-4px_0_0_rgb(0_0_0/0.15)] transition-[width] duration-500 motion-reduce:transition-none"
            style={{ width: `${percent}%` }}
          />
        </div>
      </div>

      {result ? (
        <GrammarAnswerFeedback
          key={exercise.exerciseId}
          exercise={exercise}
          result={result}
          pointsAwarded={awarded[exercise.exerciseId] ?? null}
          onNext={next}
          finish={allAnswered ? { onFinish, finishing, error: finishError } : null}
        />
      ) : exercise.type === 'choice' ? (
        <GrammarChoiceExercise
          key={exercise.exerciseId}
          exercise={exercise}
          selected={draft && 'optionId' in draft ? draft.optionId : null}
          onSelect={(optionId) => {
            setDraft({ optionId });
            // Tras elegir, Enter comprueba: el foco pasa a "Comprobar" (ya activo en el próximo render).
            requestAnimationFrame(() => checkRef.current?.focus());
          }}
          footer={footer}
          tip={tipBox}
        />
      ) : (
        <GrammarOrderExercise
          key={exercise.exerciseId}
          exercise={exercise}
          placed={draft && 'wordIds' in draft ? draft.wordIds : []}
          onChange={(wordIds) => setDraft({ wordIds })}
          footer={footer}
          tip={tipBox}
        />
      )}

      {answerError && !answer.isPending && <AnswerErrorAlert error={answerError} onRetry={check} />}
    </section>
  );
}
