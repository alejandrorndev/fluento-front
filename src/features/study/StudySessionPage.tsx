import { useState } from 'react';
import { useLocation, useParams } from 'react-router';
import type { ApiError } from '@/shared/api/api-error';
import { Button } from '@/shared/ui/Button';
import { ButtonLink } from '@/shared/ui/ButtonLink';
import { Card } from '@/shared/ui/Card';
import { ErrorState } from '@/shared/ui/ErrorState';
import { Skeleton } from '@/shared/ui/Skeleton';
import { StudyErrorCode, type StudySessionDto } from './api';
import { AnswerFeedback } from './AnswerFeedback';
import { ChoiceExercise } from './ChoiceExercise';
import { AnswerErrorAlert } from './parts';
import { PresentationCard } from './PresentationCard';
import {
  useCompleteSession,
  useStudySession,
  useSubmitAnswer,
  type StudySessionLocationState,
} from './queries';
import { SessionHeader } from './SessionHeader';
import { SessionSummary } from './SessionSummary';
import { tipsUnlocked } from './hints';
import { nextExercise, sessionMistakes } from './session-state';
import { useFocusOnMount } from './use-focus-on-mount';
import { WriteExercise } from './WriteExercise';

/** Errores de respuesta que se resuelven recargando la sesión, sin aviso de reintento. */
const reloadCodes: string[] = [
  StudyErrorCode.ExerciseAlreadyAnswered,
  StudyErrorCode.SessionAlreadyCompleted,
];

const notFoundCodes: string[] = [StudyErrorCode.SessionNotFound, StudyErrorCode.ValidationError];

/**
 * `/study/:sessionId`. La clave reinicia el estado local al pasar a otra sesión.
 * Todo (ejercicio, corrección y resumen) va en una columna de lectura centrada de 720 px como máximo.
 */
export function StudySessionPage() {
  const { sessionId = '' } = useParams();
  return (
    <div className="mx-auto w-full max-w-180">
      <StudySession key={sessionId} sessionId={sessionId} />
    </div>
  );
}

function StudySession({ sessionId }: { sessionId: string }) {
  const session = useStudySession(sessionId);
  const isRetrying = session.error !== null && session.isFetching;

  if (session.isPending || isRetrying) return <SessionSkeleton />;
  if (session.error) {
    // Un id con formato inválido (400) es, para el usuario, una sesión que no existe.
    if (notFoundCodes.includes(session.error.code)) return <SessionNotFound />;
    return <ErrorState message={session.error.message} onRetry={() => void session.refetch()} />;
  }
  if (session.data.status === 'completed' && session.data.summary) {
    return <SessionSummary summary={session.data.summary} topicId={session.data.topicId} />;
  }
  return <OpenSession session={session.data} reload={() => session.refetch()} />;
}

type OpenSessionProps = { session: StudySessionDto; reload: () => Promise<unknown> };

function OpenSession({ session, reload }: OpenSessionProps) {
  const answer = useSubmitAnswer(session.id);
  const complete = useCompleteSession(session.id);
  /** Ejercicio recién respondido cuya corrección está en pantalla. */
  const [feedbackId, setFeedbackId] = useState<string | null>(null);
  /** Palabras nuevas cuya tarjeta de presentación ya se vio. */
  const [introduced, setIntroduced] = useState<ReadonlySet<string>>(new Set());
  const location = useLocation();
  /** Se pidió un tema, pero el back retomó la sesión abierta: se avisa hasta la primera respuesta. */
  const [showResumedNotice, setShowResumedNotice] = useState(
    (location.state as StudySessionLocationState)?.resumedOtherTopic === true,
  );

  const next = nextExercise(session);
  const hintUnlocked = tipsUnlocked(sessionMistakes(session));
  const feedbackExercise = feedbackId
    ? session.exercises.find((exercise) => exercise.exerciseId === feedbackId)
    : undefined;

  const submit = (exerciseId: string, value: string) => {
    setShowResumedNotice(false);
    answer.mutate(
      { exerciseId, answer: value },
      {
        onSuccess: (result) => setFeedbackId(result.exerciseId),
        onError: (error) => {
          if (!reloadCodes.includes(error.code)) return;
          // El servidor ya tiene una respuesta: se continúa desde su estado.
          void reload().then(() => {
            answer.reset();
            if (error.code === StudyErrorCode.ExerciseAlreadyAnswered) setFeedbackId(exerciseId);
          });
        },
      },
    );
  };

  const finish = () =>
    complete.mutate(undefined, {
      onError: (error) => {
        if (error.code === StudyErrorCode.SessionNotFinished) void reload();
      },
    });

  const continueSession = () => {
    answer.reset();
    setFeedbackId(null);
  };

  const answerError =
    answer.error && !reloadCodes.includes(answer.error.code) ? answer.error : null;
  const finishState = {
    onFinish: finish,
    finishing: complete.isPending,
    error: complete.error?.code === StudyErrorCode.SessionNotFinished ? null : complete.error,
  };

  let content;
  if (feedbackExercise?.result) {
    content = (
      <AnswerFeedback
        key={feedbackExercise.exerciseId}
        exercise={feedbackExercise}
        result={feedbackExercise.result}
        streak={session.progress.consecutiveCorrect}
        totals={answer.data?.exerciseId === feedbackExercise.exerciseId ? answer.data.stats : null}
        onContinue={continueSession}
        finish={next ? null : finishState}
      />
    );
  } else if (!next) {
    content = <FinishCard {...finishState} />;
  } else if (next.presentation && !introduced.has(next.exerciseId)) {
    content = (
      <PresentationCard
        key={`presentation-${next.exerciseId}`}
        word={next.word}
        term={'term' in next.word ? next.word.term : undefined}
        presentation={next.presentation}
        onContinue={() => setIntroduced((ids) => new Set(ids).add(next.exerciseId))}
      />
    );
  } else if (next.type === 'choice') {
    content = (
      <ChoiceExercise
        key={next.exerciseId}
        exercise={next}
        hintUnlocked={hintUnlocked}
        submitting={answer.isPending}
        error={answerError}
        onAnswer={(value) => submit(next.exerciseId, value)}
      />
    );
  } else {
    content = (
      <WriteExercise
        key={next.exerciseId}
        exercise={next}
        hintUnlocked={hintUnlocked}
        submitting={answer.isPending}
        error={answerError}
        onAnswer={(value) => submit(next.exerciseId, value)}
      />
    );
  }

  return (
    <section className="flex flex-col gap-6">
      <h1 className="sr-only">Sesión de estudio</h1>
      <SessionHeader progress={session.progress} />
      {showResumedNotice && <ResumedNotice />}
      {content}
    </section>
  );
}

/** Aviso al retomar una sesión abierta cuando se había elegido otro tema. */
function ResumedNotice() {
  return (
    <p
      role="status"
      className="flex gap-3 rounded-2xl border-2 border-streak/40 bg-streak/10 px-4 py-3 font-semibold"
    >
      <span aria-hidden="true">⏯️</span>
      <span>
        Tenías una sesión a medias, así que la retomamos. El tema que elegiste se usará en tu
        próxima sesión.
      </span>
    </p>
  );
}

type FinishCardProps = {
  onFinish: () => void;
  finishing: boolean;
  error: ApiError | null;
};

/** Todos los ejercicios respondidos (por ejemplo, al recargar tras el último). */
function FinishCard({ onFinish, finishing, error }: FinishCardProps) {
  const buttonRef = useFocusOnMount<HTMLButtonElement>();
  return (
    <Card className="flex flex-col items-center gap-4 text-center">
      <span aria-hidden="true" className="text-6xl">
        🏁
      </span>
      <p className="text-xl font-bold">¡Respondiste todos los ejercicios!</p>
      {error && <AnswerErrorAlert error={error} onRetry={onFinish} />}
      <Button
        ref={buttonRef}
        onClick={onFinish}
        disabled={finishing}
        className="w-full text-lg sm:w-auto"
      >
        {finishing ? 'Terminando…' : 'Terminar sesión'}
      </Button>
    </Card>
  );
}

function SessionNotFound() {
  return (
    <Card role="alert" className="flex flex-col items-center gap-4 text-center">
      <span aria-hidden="true" className="text-5xl">
        🧭
      </span>
      <p className="text-lg font-bold">No encontramos esta sesión</p>
      <p className="text-muted">Puede que el enlace no sea correcto. Empieza una sesión nueva.</p>
      <ButtonLink to="/study">Ir a Estudiar</ButtonLink>
    </Card>
  );
}

function SessionSkeleton() {
  return (
    <div aria-busy="true" className="flex flex-col gap-6">
      <span className="sr-only">Cargando la sesión…</span>
      <Skeleton className="h-4 w-full" />
      <Card className="flex flex-col gap-4">
        <Skeleton className="h-10 w-1/2" />
        <Skeleton className="h-6 w-32" />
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
