import { useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router';
import type { AchievementDto } from '@/features/achievements/api';
import { tipsUnlocked } from '@/features/study/hints';
import { AnswerErrorAlert } from '@/features/study/parts';
import { useSound } from '@/shared/sound';
import { Button } from '@/shared/ui/Button';
import { ButtonLink } from '@/shared/ui/ButtonLink';
import { Card } from '@/shared/ui/Card';
import { ErrorState } from '@/shared/ui/ErrorState';
import { Skeleton } from '@/shared/ui/Skeleton';
import {
  ListeningErrorCode,
  type ListeningAnswerResultDto,
  type ListeningItemDto,
  type ListeningSessionDto,
} from './api';
import { ChooseItem } from './ChooseItem';
import { DictationItem } from './DictationItem';
import { ListeningFeedback } from './ListeningFeedback';
import { ListeningHeader } from './ListeningHeader';
import { ListeningSummary } from './ListeningSummary';
import {
  useAnswerListeningItem,
  useCompleteListeningSession,
  useListeningSession,
  useStartListeningSession,
} from './queries';
import {
  answeredCount,
  currentItem,
  isLastPending,
  mistakesCount,
  pointsSoFar,
} from './session-state';
import { VoiceGate } from './VoiceGate';

/** Errores que se resuelven volviendo a pedir la sesión: el servidor ya va por delante. */
const reloadCodes: string[] = [
  ListeningErrorCode.ItemAlreadyAnswered,
  ListeningErrorCode.SessionFinished,
];

const notFoundCodes: string[] = [
  ListeningErrorCode.SessionNotFound,
  ListeningErrorCode.ValidationError,
];

/**
 * `/listening/:sessionId`: los 10 ítems y el resumen. Al recargar se retoma en el primer ítem sin
 * responder. La clave reinicia el estado local al pasar a otra sesión. Columna de 720 px como máximo.
 */
export function ListeningSessionPage() {
  const { sessionId = '' } = useParams();
  return (
    <div className="mx-auto w-full max-w-180">
      <ListeningSessionScreen key={sessionId} sessionId={sessionId} />
    </div>
  );
}

function ListeningSessionScreen({ sessionId }: { sessionId: string }) {
  const session = useListeningSession(sessionId);
  const isRetrying = session.error !== null && session.isFetching;

  if (session.isPending || isRetrying) return <SessionSkeleton />;
  if (session.error) {
    if (notFoundCodes.includes(session.error.code) || session.error.statusCode === 404) {
      return <SessionNotFound />;
    }
    return <ErrorState message={session.error.message} onRetry={() => void session.refetch()} />;
  }
  return <SessionView session={session.data} reload={() => session.refetch()} />;
}

type Feedback = { item: ListeningItemDto; answerGiven: string; result: ListeningAnswerResultDto };

type SessionViewProps = { session: ListeningSessionDto; reload: () => Promise<unknown> };

function SessionView({ session, reload }: SessionViewProps) {
  const answer = useAnswerListeningItem(session.id);
  const complete = useCompleteListeningSession(session.id);
  /** Corrección en pantalla: se mantiene hasta pulsar "Siguiente". */
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [newAchievements, setNewAchievements] = useState<AchievementDto[]>([]);
  const play = useSound();
  /** Aciertos seguidos en esta sesión (sube el tono de `correct`). */
  const combo = useRef(0);
  /** Ítem cuya corrección ya sonó: el efecto puede repetirse (StrictMode) sin volver a sonar. */
  const soundedItem = useRef<string | null>(null);

  // La corrección suena en un efecto, no al llegar la respuesta: en el mismo commit se desmonta el
  // audio del ítem, que corta la voz y libera la supresión de sonidos; así el sonido no se pisa con
  // la voz ni se pierde por ella.
  useEffect(() => {
    if (!feedback || soundedItem.current === feedback.item.itemId) return;
    soundedItem.current = feedback.item.itemId;
    // "No lo entendí": sin sonido de error (y la racha de aciertos se corta sin más).
    if (feedback.result.skipped) {
      combo.current = 0;
    } else if (feedback.result.correct) {
      combo.current += 1;
      play('correct', { combo: combo.current });
    } else {
      combo.current = 0;
      play('incorrect');
    }
  }, [feedback, play]);

  if (session.status === 'completed') {
    if (session.summary) {
      return (
        <ListeningSummary
          summary={session.summary}
          newAchievements={newAchievements}
          items={session.items}
        />
      );
    }
    return <SessionEnded message="Esta sesión ya terminó." />;
  }
  if (session.status === 'abandoned') {
    return <SessionEnded message="Empezaste otra sesión después de esta, así que quedó cerrada." />;
  }

  const finish = () =>
    complete.mutate(undefined, {
      onSuccess: (result) => {
        play(result.summary.perfect ? 'perfect' : 'complete');
        setNewAchievements(result.newAchievements ?? []);
        setFeedback(null);
      },
      onError: (error) => {
        if (error.code === ListeningErrorCode.SessionFinished) void reload();
      },
    });

  const submit = (item: ListeningItemDto, body: { optionId: string } | { text: string }) => {
    const answerGiven = 'optionId' in body ? body.optionId : body.text;
    answer.mutate(
      { itemId: item.itemId, ...body },
      {
        onSuccess: (result) => setFeedback({ item, answerGiven, result }),
        onError: (error) => {
          if (!reloadCodes.includes(error.code)) return;
          void reload().then(() => answer.reset());
        },
      },
    );
  };

  const next = () => {
    if (feedback && isLastPending(session, feedback.item.itemId)) {
      finish();
      return;
    }
    answer.reset();
    setFeedback(null);
  };

  const answerError =
    answer.error && !reloadCodes.includes(answer.error.code) ? answer.error : null;
  const completeError =
    complete.error && complete.error.code !== ListeningErrorCode.SessionFinished
      ? complete.error
      : null;
  const item = currentItem(session);
  const hintUnlocked = tipsUnlocked(mistakesCount(session));

  let content;
  if (feedback) {
    content = (
      <ListeningFeedback
        key={feedback.item.itemId}
        item={feedback.item}
        answerGiven={feedback.answerGiven}
        result={feedback.result}
        isLast={isLastPending(session, feedback.item.itemId)}
        finishing={complete.isPending}
        onNext={next}
      />
    );
  } else if (!item) {
    // Todos respondidos (p. ej. se recargó tras el último): falta completar la sesión.
    content = (
      <Card className="flex flex-col items-center gap-4 text-center">
        <span aria-hidden="true" className="text-5xl">
          🏁
        </span>
        <p className="text-xl font-bold">¡Respondiste los {session.items.length} audios!</p>
        <Button onClick={finish} disabled={complete.isPending} className="text-lg">
          {complete.isPending ? 'Calculando…' : 'Ver resultado'}
        </Button>
      </Card>
    );
  } else if (item.type === 'choose') {
    content = (
      <ChooseItem
        key={item.itemId}
        audioText={item.audioText}
        options={item.options}
        hintUnlocked={hintUnlocked}
        submitting={answer.isPending}
        error={answerError}
        onAnswer={(optionId) => submit(item, { optionId })}
      />
    );
  } else {
    content = (
      <DictationItem
        key={item.itemId}
        itemId={item.itemId}
        audioText={item.audioText}
        hintUnlocked={hintUnlocked}
        submitting={answer.isPending}
        error={answerError}
        onAnswer={(text) => submit(item, { text })}
      />
    );
  }

  return (
    <section className="flex flex-col gap-6">
      <h1 className="sr-only">Escuchar</h1>
      <ListeningHeader
        answered={answeredCount(session)}
        total={session.items.length}
        points={pointsSoFar(session)}
      />
      <VoiceGate>{content}</VoiceGate>
      {completeError && <AnswerErrorAlert error={completeError} onRetry={finish} />}
    </section>
  );
}

function SessionEnded({ message }: { message: string }) {
  const start = useStartListeningSession();
  const begin = () => start.mutate();
  return (
    <Card className="flex flex-col items-center gap-4 text-center">
      <span aria-hidden="true" className="text-5xl">
        🎧
      </span>
      <h1 className="text-2xl font-extrabold">Sesión cerrada</h1>
      <p className="text-muted">{message}</p>
      {start.error && <AnswerErrorAlert error={start.error} onRetry={begin} />}
      <Button onClick={begin} disabled={start.isPending} className="text-lg">
        {start.isPending ? 'Preparando…' : 'Empezar otra sesión'}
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
      <h1 className="text-lg font-bold">No encontramos esta sesión</h1>
      <p className="text-muted">Puede que el enlace no sea correcto. Empieza una sesión nueva.</p>
      <ButtonLink to="/listening">Ir a Escuchar</ButtonLink>
    </Card>
  );
}

function SessionSkeleton() {
  return (
    <div aria-busy="true" className="flex flex-col gap-6">
      <span className="sr-only">Cargando la sesión…</span>
      <Skeleton className="h-8 w-48" />
      <Card className="flex flex-col items-center gap-4">
        <Skeleton className="size-24 rounded-full" />
        <div className="grid w-full gap-3 sm:grid-cols-2">
          {Array.from({ length: 4 }, (_, index) => (
            <Skeleton key={index} className="h-16" />
          ))}
        </div>
      </Card>
    </div>
  );
}
