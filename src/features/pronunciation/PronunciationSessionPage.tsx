import { useRef, useState } from 'react';
import { useParams } from 'react-router';
import { AnswerErrorAlert } from '@/features/study/parts';
import { TipBox } from '@/features/study/TipBox';
import { useFocusOnMount } from '@/features/study/use-focus-on-mount';
import { useSound } from '@/shared/sound';
import { MicButton } from '@/shared/speech/MicButton';
import { SpeakButton } from '@/shared/speech/SpeakButton';
import { isRecognitionSupported, type RecognitionErrorCode } from '@/shared/speech/recognition';
import { Button } from '@/shared/ui/Button';
import { ButtonLink } from '@/shared/ui/ButtonLink';
import { Card } from '@/shared/ui/Card';
import { ErrorState } from '@/shared/ui/ErrorState';
import { Skeleton } from '@/shared/ui/Skeleton';
import {
  PronunciationErrorCode,
  type PronunciationAttemptResultDto,
  type PronunciationCompleteResultDto,
  type PronunciationSessionDto,
  type PronunciationSessionStatus,
} from './api';
import { AttemptResult } from './AttemptResult';
import { MicPermissionHelp, UnsupportedNotice } from './Notices';
import { PronunciationItemCard } from './PronunciationItemCard';
import { PronunciationSummary } from './PronunciationSummary';
import {
  useCompletePronunciationSession,
  usePronunciationSession,
  useSkipPronunciationItem,
  useSubmitPronunciationAttempt,
} from './queries';
import { isGoodQuality, isItemTouched, isPerfectSession, resumeIndex } from './session-state';

const notFoundCodes: string[] = [
  PronunciationErrorCode.SessionNotFound,
  PronunciationErrorCode.ValidationError,
];

/** Errores que se resuelven recargando la sesión: el servidor ya va por delante. */
const reloadCodes: string[] = [
  PronunciationErrorCode.SessionFinished,
  PronunciationErrorCode.NoAttemptsLeft,
];

/** `/pronunciation/:sessionId`. La clave reinicia el estado local al pasar a otra sesión. */
export function PronunciationSessionPage() {
  const { sessionId = '' } = useParams();
  return (
    <div className="mx-auto w-full max-w-180">
      <PronunciationSession key={sessionId} sessionId={sessionId} />
    </div>
  );
}

function PronunciationSession({ sessionId }: { sessionId: string }) {
  const session = usePronunciationSession(sessionId);
  const isRetrying = session.error !== null && session.isFetching;
  /** Resumen y logros de la sesión recién terminada aquí (el back no los guarda en la sesión). */
  const [completed, setCompleted] = useState<PronunciationCompleteResultDto | null>(null);

  if (session.isPending || isRetrying) return <SessionSkeleton />;
  if (session.error) {
    if (notFoundCodes.includes(session.error.code)) return <SessionNotFound />;
    return <ErrorState message={session.error.message} onRetry={() => void session.refetch()} />;
  }
  if (completed) {
    return (
      <PronunciationSummary
        items={session.data.items}
        summary={completed.summary}
        newAchievements={completed.newAchievements}
      />
    );
  }
  if (session.data.status !== 'active') return <SessionClosed status={session.data.status} />;
  return (
    <Practice session={session.data} reload={() => session.refetch()} onCompleted={setCompleted} />
  );
}

type PracticeProps = {
  session: PronunciationSessionDto;
  reload: () => Promise<unknown>;
  onCompleted: (result: PronunciationCompleteResultDto) => void;
};

type LastResult = {
  itemId: string;
  result: PronunciationAttemptResultDto;
  attempt: number;
  /** Intentos fallidos (🔴) del ítem en esta visita. */
  failures: number;
};

/** Intentos fallidos del mismo ítem tras los que aparece la pista (antes del último intento). */
const FAILURES_BEFORE_TIP = 2;

function Practice({ session, reload, onCompleted }: PracticeProps) {
  const attempt = useSubmitPronunciationAttempt(session.id);
  const skip = useSkipPronunciationItem(session.id);
  const complete = useCompletePronunciationSession(session.id);
  const [supported] = useState(isRecognitionSupported);
  /** Al retomar se sigue por el primer ítem sin intentos ni salto. */
  const [activeIndex, setActiveIndex] = useState(() => resumeIndex(session));
  const [lastResult, setLastResult] = useState<LastResult | null>(null);
  const [micError, setMicError] = useState<RecognitionErrorCode | null>(null);
  const [lastAlternatives, setLastAlternatives] = useState<string[] | null>(null);
  const [skippingAll, setSkippingAll] = useState(false);
  const play = useSound();
  /** Intentos buenos seguidos en esta sesión (sube el tono de `correct`). */
  const combo = useRef(0);

  const total = session.items.length;
  const item = session.items[activeIndex];

  const finish = () =>
    complete.mutate(undefined, {
      onSuccess: (result) => {
        // Suena al aparecer el resumen: `perfect` si todos los ítems quedaron bien.
        play(isPerfectSession(session.items) ? 'perfect' : 'complete');
        onCompleted(result);
      },
      onError: (error) => {
        if (error.code === PronunciationErrorCode.SessionFinished) void reload();
      },
    });

  const goNext = () => {
    attempt.reset();
    skip.reset();
    setLastResult(null);
    setMicError(null);
    setLastAlternatives(null);
    if (activeIndex + 1 >= total) {
      setActiveIndex(total);
      finish();
    } else {
      setActiveIndex(activeIndex + 1);
    }
  };

  const send = (alternatives: string[]) => {
    if (!item) return;
    setLastAlternatives(alternatives);
    attempt.mutate(
      { itemId: item.itemId, alternatives },
      {
        onSuccess: (result) => {
          // Suena junto con el semáforo: 🟢/🟡 es acierto, 🔴 "Inténtalo otra vez" es fallo.
          if (isGoodQuality(result.quality)) {
            combo.current += 1;
            play('correct', { combo: combo.current });
          } else {
            combo.current = 0;
            play('incorrect');
          }
          setLastResult((previous) => ({
            itemId: item.itemId,
            result,
            attempt: (previous?.attempt ?? 0) + 1,
            failures:
              (previous?.itemId === item.itemId ? previous.failures : 0) +
              (isGoodQuality(result.quality) ? 0 : 1),
          }));
        },
        onError: (error) => {
          if (reloadCodes.includes(error.code)) void reload();
        },
      },
    );
  };

  const skipItem = () => {
    if (!item) return;
    skip.mutate(item.itemId, { onSuccess: goNext });
  };

  /** Sin reconocimiento: salta todo lo que queda y muestra el resumen. */
  const skipSession = async () => {
    setSkippingAll(true);
    try {
      for (const pending of session.items.slice(activeIndex)) {
        if (!isItemTouched(pending)) await skip.mutateAsync(pending.itemId);
      }
      setActiveIndex(total);
      finish();
    } catch {
      // El error queda en `skip.error` y se muestra con su "Reintentar".
    } finally {
      setSkippingAll(false);
    }
  };

  if (!item) {
    return <AllDone completing={complete.isPending} error={complete.error} onFinish={finish} />;
  }

  const result = lastResult?.itemId === item.itemId ? lastResult.result : null;
  const touched = result !== null || isItemTouched(item);
  const noAttemptsLeft = item.attemptsLeft === 0;
  const isLast = activeIndex + 1 >= total;
  // Tras el 2.º intento fallido, si queda alguno: oírlo lento y fijarse en lo que no se reconoció.
  const showTip =
    result !== null &&
    lastResult !== null &&
    lastResult.failures >= FAILURES_BEFORE_TIP &&
    !isGoodQuality(result.quality) &&
    !noAttemptsLeft;
  const missedWords = result?.words.filter((word) => !word.matched).map((word) => word.word) ?? [];
  const attemptError =
    attempt.error && attempt.error.code !== PronunciationErrorCode.SessionFinished
      ? attempt.error
      : null;

  return (
    <section className="flex flex-col gap-6">
      <h1 className="sr-only">Pronunciar</h1>
      <Progress index={activeIndex} total={total} />
      {!supported && (
        <UnsupportedNotice onSkipSession={() => void skipSession()} skipping={skippingAll} />
      )}

      <PronunciationItemCard key={item.itemId} item={item}>
        {result && <AttemptResult key={lastResult?.attempt} result={result} />}

        {showTip && (
          <TipBox
            key={`tip-${lastResult?.attempt}`}
            action={<SpeakButton text={item.textEn} slow label="Escuchar lento otra vez" />}
          >
            {missedWords.length > 0 ? (
              <p>
                Escúchalo lento y fíjate en:{' '}
                <span lang="en" className="font-extrabold">
                  {missedWords.join(', ')}
                </span>
              </p>
            ) : (
              <p>Escúchalo lento y dilo con calma, palabra por palabra.</p>
            )}
          </TipBox>
        )}

        {attemptError?.code === PronunciationErrorCode.NoAttemptsLeft ? (
          <p role="alert" className="text-center font-semibold text-error">
            Ya usaste los 3 intentos de este ítem. Sigue con el siguiente.
          </p>
        ) : (
          noAttemptsLeft &&
          touched && (
            <p className="text-center font-semibold text-muted">
              No quedan intentos para este ítem.
            </p>
          )
        )}

        {attemptError && attemptError.code !== PronunciationErrorCode.NoAttemptsLeft && (
          <AnswerErrorAlert
            error={attemptError}
            onRetry={() => lastAlternatives && send(lastAlternatives)}
          />
        )}

        {supported && !noAttemptsLeft && (
          <div className="flex flex-col items-center gap-2">
            <MicButton
              key={`${item.itemId}-${lastResult?.attempt ?? 0}`}
              label={result ? `Intentar de nuevo (quedan ${item.attemptsLeft})` : 'Dilo'}
              size={result ? 'md' : 'lg'}
              disabled={attempt.isPending}
              hideWhenUnsupported
              onResult={(recognized) => send(recognized.alternatives)}
              onStateChange={(state) => {
                if (state.status === 'error') setMicError(state.error);
                else if (state.status === 'listening') setMicError(null);
              }}
            />
            {attempt.isPending && (
              <p role="status" className="font-semibold text-muted">
                Comprobando…
              </p>
            )}
          </div>
        )}

        {micError === 'not-allowed' && <MicPermissionHelp />}
      </PronunciationItemCard>

      {skip.error && <AnswerErrorAlert error={skip.error} onRetry={skipItem} />}

      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        {!touched && (
          <Button
            variant="secondary"
            onClick={skipItem}
            disabled={skip.isPending || attempt.isPending}
          >
            {skip.isPending ? 'Saltando…' : 'Saltar (no puedo hablar ahora)'}
          </Button>
        )}
        {touched && (
          <Button onClick={goNext} disabled={attempt.isPending} className="text-lg">
            {isLast ? 'Ver resumen' : 'Siguiente'}
          </Button>
        )}
      </div>
    </section>
  );
}

function Progress({ index, total }: { index: number; total: number }) {
  const percent = total > 0 ? Math.round((index / total) * 100) : 0;
  return (
    <div className="flex flex-col gap-2">
      <p className="font-bold text-muted">
        Ítem {index + 1} de {total}
      </p>
      <div
        role="progressbar"
        aria-label="Progreso de la sesión"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={index}
        aria-valuetext={`${index} de ${total} ítems hechos`}
        className="h-3 overflow-hidden rounded-full bg-border"
      >
        <div
          className="h-full rounded-full bg-brand-cool transition-[width] duration-500 motion-reduce:transition-none"
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  );
}

type AllDoneProps = {
  completing: boolean;
  error: ReturnType<typeof useCompletePronunciationSession>['error'];
  onFinish: () => void;
};

/** Todos los ítems trabajados (al retomar, o mientras se calcula el resumen). */
function AllDone({ completing, error, onFinish }: AllDoneProps) {
  const buttonRef = useFocusOnMount<HTMLButtonElement>();
  return (
    <Card className="flex flex-col items-center gap-4 text-center">
      <h1 className="text-2xl font-extrabold text-primary">Ya pasaste por todos los ítems</h1>
      {error && error.code !== PronunciationErrorCode.SessionFinished && (
        <AnswerErrorAlert error={error} onRetry={onFinish} />
      )}
      <Button ref={buttonRef} onClick={onFinish} disabled={completing} className="text-lg">
        {completing ? 'Calculando…' : 'Ver resumen'}
      </Button>
    </Card>
  );
}

/**
 * Sesión terminada (al recargar: el resumen solo se ve al completarla) o abandonada (se empezó
 * otra).
 */
function SessionClosed({ status }: { status: PronunciationSessionStatus }) {
  const completed = status === 'completed';
  return (
    <Card className="flex flex-col items-center gap-4 text-center">
      <span aria-hidden="true" className="text-5xl">
        {completed ? '🏁' : '🔒'}
      </span>
      <h1 className="text-2xl font-extrabold text-primary">
        {completed ? 'Sesión terminada' : 'Esta sesión ya está cerrada'}
      </h1>
      <p className="text-muted">
        {completed
          ? 'Sus puntos ya se sumaron. ¿Practicamos otra vez?'
          : 'Se cerró al empezar otra. Puedes empezar una sesión nueva.'}
      </p>
      <ButtonLink to="/pronunciation">Ir a Pronunciar</ButtonLink>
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
      <ButtonLink to="/pronunciation">Ir a Pronunciar</ButtonLink>
    </Card>
  );
}

function SessionSkeleton() {
  return (
    <div aria-busy="true" className="flex flex-col gap-6">
      <span className="sr-only">Cargando la sesión…</span>
      <Skeleton className="h-8 w-48" />
      <Card className="flex flex-col items-center gap-4">
        <Skeleton className="h-6 w-20" />
        <Skeleton className="h-12 w-2/3" />
        <Skeleton className="h-20 w-20 rounded-full" />
      </Card>
    </div>
  );
}
