import { useRef, useState } from 'react';
import { useParams } from 'react-router';
import type { AchievementDto } from '@/features/achievements/api';
import { ChoiceExercise } from '@/features/study/ChoiceExercise';
import { tipsUnlocked } from '@/features/study/hints';
import { WriteExercise } from '@/features/study/WriteExercise';
import { useSound, type SoundName } from '@/shared/sound';
import { ButtonLink } from '@/shared/ui/ButtonLink';
import { Card } from '@/shared/ui/Card';
import { ErrorState } from '@/shared/ui/ErrorState';
import { Skeleton } from '@/shared/ui/Skeleton';
import { AbandonDialog } from './AbandonDialog';
import {
  SurvivalErrorCode,
  type SurvivalAnswerResultDto,
  type SurvivalExerciseDto,
  type SurvivalRunDto,
} from './api';
import { useAbandonSurvivalRun, useSubmitSurvivalAnswer, useSurvivalRun } from './queries';
import { SurvivalEnd } from './SurvivalEnd';
import { SurvivalFeedback } from './SurvivalFeedback';
import { SurvivalHeader } from './SurvivalHeader';
import { isNewRecord, runOf } from './survival-state';

/** Errores que se resuelven recargando la partida: el servidor ya va por delante. */
const reloadCodes: string[] = [
  SurvivalErrorCode.RunFinished,
  SurvivalErrorCode.ExerciseAlreadyAnswered,
];

const notFoundCodes: string[] = [SurvivalErrorCode.RunNotFound, SurvivalErrorCode.ValidationError];

/**
 * `/survival/:runId`. La clave reinicia el estado local al pasar a otra partida.
 * Partida y final van en una columna de lectura centrada de 720 px como máximo.
 */
export function SurvivalRunPage() {
  const { runId = '' } = useParams();
  return (
    <div className="mx-auto w-full max-w-180">
      <SurvivalRun key={runId} runId={runId} />
    </div>
  );
}

function SurvivalRun({ runId }: { runId: string }) {
  const run = useSurvivalRun(runId);
  const isRetrying = run.error !== null && run.isFetching;

  if (run.isPending || isRetrying) return <RunSkeleton />;
  if (run.error) {
    if (notFoundCodes.includes(run.error.code)) return <RunNotFound />;
    return <ErrorState message={run.error.message} onRetry={() => void run.refetch()} />;
  }
  return <RunView run={run.data} reload={() => run.refetch()} />;
}

type Feedback = {
  exercise: SurvivalExerciseDto;
  answerGiven: string;
  result: SurvivalAnswerResultDto;
};

type RunViewProps = { run: SurvivalRunDto; reload: () => Promise<unknown> };

/**
 * Sonido de la pantalla final: `gameOver` sin vidas; al responderlas todas, `perfect` sin perder
 * ninguna vida y si no `complete`; terminada a mano, `complete` (cierre neutro).
 */
function endSound(run: SurvivalRunDto): SoundName {
  if (run.finishedReason === 'lost') return 'gameOver';
  if (run.finishedReason === 'cleared' && run.lives === run.maxLives) return 'perfect';
  return 'complete';
}

/**
 * Sonidos: al aparecer cada corrección, `correct` con el combo de aciertos seguidos de esta
 * partida (en esta pantalla) o `lifeLost`, que lo reinicia; al aparecer el final (tras "Siguiente"
 * en la última corrección, o al confirmar "Terminar partida"), `endSound`. Una partida que ya
 * llega terminada al recargar no suena.
 */
function RunView({ run, reload }: RunViewProps) {
  const answer = useSubmitSurvivalAnswer(run.id);
  const abandon = useAbandonSurvivalRun(run.id);
  /** Corrección en pantalla; se mantiene aunque la respuesta haya terminado la partida. */
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [newRecord, setNewRecord] = useState(false);
  /** Logros de la respuesta o el abandono que terminó la partida, para el final. */
  const [newAchievements, setNewAchievements] = useState<AchievementDto[]>([]);
  const [confirming, setConfirming] = useState(false);
  /** Aciertos seguidos en esta partida, para el tono de `correct`. */
  const comboRef = useRef(0);
  const play = useSound();

  if (run.status === 'finished' && !feedback) {
    return <SurvivalEnd run={run} isNewRecord={newRecord} newAchievements={newAchievements} />;
  }

  const submit = (exercise: SurvivalExerciseDto, value: string) => {
    answer.mutate(
      { exerciseId: exercise.exerciseId, answer: value },
      {
        onSuccess: (result) => {
          setFeedback({ exercise, answerGiven: value, result });
          if (result.correct) {
            comboRef.current += 1;
            play('correct', { combo: comboRef.current });
          } else {
            comboRef.current = 0;
            play('lifeLost');
          }
          if (result.isNewRecord) setNewRecord(true);
          if (result.finished) setNewAchievements(result.newAchievements ?? []);
        },
        onError: (error) => {
          if (!reloadCodes.includes(error.code)) return;
          void reload().then(() => answer.reset());
        },
      },
    );
  };

  const next = () => {
    answer.reset();
    setFeedback(null);
    // La corrección era la última: ahora aparece el final.
    if (run.status === 'finished') play(endSound(run));
  };

  const closeDialog = () => {
    setConfirming(false);
    abandon.reset();
  };

  const confirmAbandon = () =>
    abandon.mutate(undefined, {
      onSuccess: (after) => {
        setNewRecord(isNewRecord(run, after));
        setNewAchievements(after.newAchievements ?? []);
        setFeedback(null);
        setConfirming(false);
        play(endSound(runOf(after)));
      },
      onError: (error) => {
        if (error.code !== SurvivalErrorCode.RunFinished) return;
        setConfirming(false);
        void reload();
      },
    });

  const answerError =
    answer.error && !reloadCodes.includes(answer.error.code) ? answer.error : null;
  const exercise = run.exercise;
  // Cada fallo quita una vida: las perdidas son los fallos de la partida (también al retomarla).
  const hintUnlocked = tipsUnlocked(run.maxLives - run.lives);

  let content;
  if (feedback) {
    content = (
      <SurvivalFeedback
        key={feedback.exercise.exerciseId}
        exercise={feedback.exercise}
        answerGiven={feedback.answerGiven}
        result={feedback.result}
        onNext={next}
      />
    );
  } else if (!exercise) {
    content = (
      <ErrorState message="No encontramos el siguiente ejercicio." onRetry={() => void reload()} />
    );
  } else if (exercise.type === 'choice') {
    content = (
      <ChoiceExercise
        key={exercise.exerciseId}
        exercise={exercise}
        hintUnlocked={hintUnlocked}
        submitting={answer.isPending}
        error={answerError}
        onAnswer={(value) => submit(exercise, value)}
      />
    );
  } else {
    content = (
      <WriteExercise
        key={exercise.exerciseId}
        exercise={exercise}
        hintUnlocked={hintUnlocked}
        submitting={answer.isPending}
        error={answerError}
        onAnswer={(value) => submit(exercise, value)}
      />
    );
  }

  return (
    <section className="flex flex-col gap-6">
      <h1 className="sr-only">Supervivencia</h1>
      <SurvivalHeader
        lives={run.lives}
        maxLives={run.maxLives}
        score={run.score}
        bestScore={run.bestScore}
        points={run.pointsAwarded}
        onEnd={run.status === 'open' ? () => setConfirming(true) : null}
      />
      {content}
      <AbandonDialog
        open={confirming}
        score={run.score}
        abandoning={abandon.isPending}
        error={abandon.error?.code === SurvivalErrorCode.RunFinished ? null : abandon.error}
        onConfirm={confirmAbandon}
        onClose={closeDialog}
      />
    </section>
  );
}

function RunNotFound() {
  return (
    <Card role="alert" className="flex flex-col items-center gap-4 text-center">
      <span aria-hidden="true" className="text-5xl">
        🧭
      </span>
      <p className="text-lg font-bold">No encontramos esta partida</p>
      <p className="text-muted">Puede que el enlace no sea correcto. Empieza una partida nueva.</p>
      <ButtonLink to="/survival">Ir a Supervivencia</ButtonLink>
    </Card>
  );
}

function RunSkeleton() {
  return (
    <div aria-busy="true" className="flex flex-col gap-6">
      <span className="sr-only">Cargando la partida…</span>
      <Skeleton className="h-8 w-48" />
      <Card className="flex flex-col gap-4">
        <Skeleton className="h-10 w-1/2" />
        <Skeleton className="h-14 w-full" />
        <div className="grid gap-3 sm:grid-cols-2">
          {Array.from({ length: 4 }, (_, index) => (
            <Skeleton key={index} className="h-16" />
          ))}
        </div>
      </Card>
    </div>
  );
}
