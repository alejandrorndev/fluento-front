import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useReducer, useRef, useState, type ReactNode } from 'react';
import { useParams } from 'react-router';
import type { ApiError } from '@/shared/api/api-error';
import { ButtonLink } from '@/shared/ui/ButtonLink';
import { Button } from '@/shared/ui/Button';
import { Card } from '@/shared/ui/Card';
import { ErrorState } from '@/shared/ui/ErrorState';
import { Skeleton } from '@/shared/ui/Skeleton';
import { PLACEMENT_PATH } from '@/shared/level';
import {
  fetchPlacementAttempt,
  PlacementErrorCode,
  placementErrorMessage,
  type PlacementAttemptDto,
} from './api';
import { ApplyResult } from './ApplyResult';
import { PlacementIntro } from './PlacementIntro';
import { PlacementQuestion } from './PlacementQuestion';
import { PlacementResult } from './PlacementResult';
import { currentItem, placementReducer, progressOf, stateFromAttempt } from './placement-state';
import {
  placementAttemptQueryKey,
  placementStatusQueryKey,
  useAnswerPlacement,
  useFinishPlacement,
  usePlacementAttempt,
  usePlacementStatus,
} from './queries';
import { StageTransition } from './StageTransition';

function PageShell({ children }: { children: ReactNode }) {
  return <div className="mx-auto flex w-full max-w-180 flex-col gap-6">{children}</div>;
}

function Loading() {
  return (
    <div role="status" aria-label="Cargando el examen" className="flex flex-col gap-4">
      <Skeleton className="h-10 w-2/3" />
      <Skeleton className="h-64" />
    </div>
  );
}

/** `/placement`: introducción, o "Continuar el examen" si hay uno abierto. */
export function PlacementPage() {
  const status = usePlacementStatus();
  return (
    <PageShell>
      {status.isPending ? (
        <Loading />
      ) : status.error ? (
        <ErrorState message={status.error.message} onRetry={() => void status.refetch()} />
      ) : (
        <PlacementIntro status={status.data} />
      )}
    </PageShell>
  );
}

/**
 * Un intento que no se puede abrir: no existe (404) o el id ni siquiera es un uuid (el back
 * responde 400 `VALIDATION_ERROR`). Reintentar daría lo mismo.
 */
function isAttemptMissing(error: ApiError): boolean {
  return (
    error.code === PlacementErrorCode.AttemptNotFound ||
    error.statusCode === 404 ||
    error.statusCode === 400
  );
}

/** `/placement/:attemptId`: el examen en curso (nuevo o retomado) y su resultado. */
export function PlacementAttemptPage() {
  const { attemptId = '' } = useParams();
  const attempt = usePlacementAttempt(attemptId);
  return (
    <PageShell>
      {/* Lo que haya en caché puede ser viejo: el examen espera a lo que diga el servidor. */}
      {attempt.isPending || !attempt.isFetchedAfterMount ? (
        <Loading />
      ) : attempt.error ? (
        isAttemptMissing(attempt.error) ? (
          <Gone text="No encontramos este examen." />
        ) : (
          <ErrorState message={attempt.error.message} onRetry={() => void attempt.refetch()} />
        )
      ) : attempt.data.status === 'abandoned' ? (
        <Gone text="Este examen caducó: pasaron más de 24 horas sin terminarlo." />
      ) : (
        <PlacementRunner key={attempt.data.id} attempt={attempt.data} />
      )}
    </PageShell>
  );
}

function Gone({ text }: { text: string }) {
  return (
    <Card role="alert" className="flex flex-col items-center gap-4 text-center">
      <p className="text-lg font-bold">{text}</p>
      <ButtonLink to={PLACEMENT_PATH}>Volver al examen de nivel</ButtonLink>
    </Card>
  );
}

/**
 * Errores tras los que la pantalla se pone al día con el intento del servidor. Un 404 al responder
 * significa que el intento ya no está abierto (terminado en otra pestaña o caducado).
 */
const RESYNC_ERRORS: ReadonlySet<string> = new Set([
  PlacementErrorCode.AttemptNotFound,
  PlacementErrorCode.AlreadyAnswered,
  PlacementErrorCode.ItemNotInStage,
  PlacementErrorCode.Incomplete,
]);

/**
 * Resultado de ponerse al día con el servidor: `expired` (la página muestra el aviso "caducó"),
 * `loaded` (se sigue donde va) o `failed` (tampoco se pudo leer el intento).
 */
type ResyncOutcome = 'expired' | 'loaded' | 'failed';

function PlacementRunner({ attempt }: { attempt: PlacementAttemptDto }) {
  const queryClient = useQueryClient();
  const [state, dispatch] = useReducer(placementReducer, attempt, stateFromAttempt);
  const answer = useAnswerPlacement();
  const finish = useFinishPlacement();
  const finishRequested = useRef(false);
  /** Ya se reintentó `finish` solo una vez tras ponerse al día: si vuelve a fallar, decide el usuario. */
  const finishResynced = useRef(false);
  /** El último error no se pudo arreglar poniéndose al día: se muestra con su salida. */
  const [stuck, setStuck] = useState(false);

  const resync = async (): Promise<ResyncOutcome> => {
    let fresh: PlacementAttemptDto;
    try {
      fresh = await fetchPlacementAttempt(state.attemptId);
    } catch {
      return 'failed';
    }
    // Un intento caducado lo muestra la página (aviso "caducó"); si no, se sigue donde va.
    queryClient.setQueryData(placementAttemptQueryKey(fresh.id), fresh);
    if (fresh.status === 'abandoned') {
      // Que el Inicio y la intro dejen de ofrecer "Continuar el examen".
      void queryClient.invalidateQueries({ queryKey: placementStatusQueryKey });
      return 'expired';
    }
    dispatch({ type: 'loaded', attempt: fresh });
    return 'loaded';
  };

  const onAnswerError = (error: ApiError) => {
    if (!RESYNC_ERRORS.has(error.code)) return;
    void resync().then((outcome) => {
      if (outcome === 'failed') setStuck(true);
    });
  };

  useEffect(() => {
    if (state.phase !== 'finishing' || finishRequested.current || finish.isError) return;
    finishRequested.current = true;
    finish.mutate(state.attemptId, {
      onSuccess: (result) => dispatch({ type: 'finished', result }),
      onError: (error) => {
        finishRequested.current = false;
        if (!RESYNC_ERRORS.has(error.code)) return;
        // Un 404 en `finish` es un intento caducado: no se vuelve a pedir el resultado, la página
        // muestra el aviso "caducó" (igual que al responder). Con otro de estos errores se pone al
        // día y, si sigue tocando pedir el resultado, lo pide otra vez (una sola vez: si no, cada
        // nuevo fallo dejaría la pantalla pidiendo sin fin).
        void resync().then((outcome) => {
          if (outcome === 'expired') return;
          if (outcome === 'loaded' && !finishResynced.current) {
            finishResynced.current = true;
            finish.reset();
            return;
          }
          setStuck(true);
        });
      },
    });
  });

  const retryFinish = () => {
    setStuck(false);
    finish.reset();
  };

  const item = currentItem(state);

  if (state.phase === 'result' && state.result) {
    return (
      <>
        <PlacementResult result={state.result} />
        <ApplyResult attemptId={state.attemptId} result={state.result} applied={state.applied} />
      </>
    );
  }

  if (state.phase === 'transition') {
    return (
      <StageTransition
        questions={state.items.length}
        onContinue={() => dispatch({ type: 'continued' })}
      />
    );
  }

  if (state.phase === 'finishing') {
    return finish.error && (stuck || !RESYNC_ERRORS.has(finish.error.code)) ? (
      <ErrorState message={placementErrorMessage(finish.error)} onRetry={retryFinish} />
    ) : (
      <Card role="status" className="text-center text-lg font-bold">
        Calculando tu nivel de inglés…
      </Card>
    );
  }

  // No debería pasar (una etapa sin preguntas): en vez de una pantalla en blanco, se ofrece
  // volver a cargar el intento.
  if (!item) {
    return (
      <ErrorState
        message="No pudimos mostrar la siguiente pregunta."
        onRetry={() => void resync()}
      />
    );
  }

  const onAnswer = (optionId: string | null) => {
    setStuck(false);
    answer.mutate(
      { attemptId: state.attemptId, body: { itemId: item.id, optionId } },
      {
        onSuccess: (response) => dispatch({ type: 'answered', itemId: item.id, response }),
        onError: onAnswerError,
      },
    );
  };

  return (
    <>
      <PlacementQuestion
        key={item.id}
        item={item}
        progress={progressOf(state)}
        onAnswer={onAnswer}
        pending={answer.isPending}
      />
      {answer.error && (stuck || !RESYNC_ERRORS.has(answer.error.code)) && (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-2xl border-2 border-error/50 bg-error/10 p-4 sm:flex-row sm:items-center sm:justify-between"
        >
          <p className="font-semibold text-error">{placementErrorMessage(answer.error)}</p>
          <Button
            variant="secondary"
            onClick={() => {
              setStuck(false);
              answer.reset();
            }}
          >
            Cerrar
          </Button>
        </div>
      )}
    </>
  );
}
