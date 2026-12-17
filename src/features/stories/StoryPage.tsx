import { useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import { dialogueLevelNames } from '@/features/dialogues/labels';
import { AnswerErrorAlert } from '@/features/study/parts';
import { levelColorClasses } from '@/features/vocabulary/labels';
import { contentLockedLevel, isContentLevelLocked, unlockLevelFor } from '@/shared/level';
import type { ApiError } from '@/shared/api/api-error';
import { Button } from '@/shared/ui/Button';
import { ButtonLink } from '@/shared/ui/ButtonLink';
import { Card } from '@/shared/ui/Card';
import { ErrorState } from '@/shared/ui/ErrorState';
import { LevelLockedCard, LevelStateBadge } from '@/shared/ui/LevelStateBadge';
import { Skeleton } from '@/shared/ui/Skeleton';
import { StoryErrorCode, type StoryDetailDto, type StoryRunDto } from './api';
import { EndingsFound } from './EndingsFound';
import { useStartStoryRun, useStory, useStoryRun } from './queries';
import { StoryReader } from './StoryReader';

/**
 * `/stories/:slug`: presentación y "Empezar a leer"; la lectura y el final van en la misma página.
 * La lectura en curso queda en la URL (`?run=<id>`): al recargar se retoma en el nodo actual con
 * `GET /story-runs/:id`. Columna de lectura centrada de 680 px como máximo.
 */
export function StoryPage() {
  const { slug = '' } = useParams();
  return (
    <div className="mx-auto w-full max-w-170">
      <StoryScreen key={slug} slug={slug} />
    </div>
  );
}

const runNotFoundCodes: string[] = [StoryErrorCode.RunNotFound, StoryErrorCode.ValidationError];

function StoryScreen({ slug }: { slug: string }) {
  const story = useStory(slug);
  const [searchParams, setSearchParams] = useSearchParams();
  const runId = searchParams.get('run');
  const run = useStoryRun(runId);
  const start = useStartStoryRun(slug);
  /**
   * Lectura empezada en esta página. Cualquier otra (la de la URL al abrir o la de "Continuar") se
   * retoma en vez de empezar.
   */
  const [startedRunId, setStartedRunId] = useState<string | null>(null);
  /** Sube al volver a pedir la lectura: monta de nuevo el lector con el estado del servidor. */
  const [version, setVersion] = useState(0);
  const [runFinished, setRunFinished] = useState(false);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);

  const begin = () => {
    start.mutate(undefined, {
      onSuccess: (created) => {
        setRunFinished(false);
        setSyncNotice(null);
        setStartedRunId(created.id);
        setSearchParams({ run: created.id }, { replace: true });
      },
    });
  };

  const resync = (error: ApiError) => {
    setSyncNotice(
      error.code === StoryErrorCode.QuestionPending
        ? 'Primero responde la pregunta: recuperamos tu lectura donde la dejaste.'
        : 'Tu lectura cambió en otra pestaña: la recuperamos donde quedó.',
    );
    void run.refetch().then(() => setVersion((value) => value + 1));
  };

  const isRetrying = story.error !== null && story.isFetching;
  if (story.isPending || isRetrying) return <ScreenSkeleton />;
  if (story.error) {
    if (story.error.code === StoryErrorCode.NotFound || story.error.statusCode === 404) {
      return <StoryNotFound />;
    }
    return <ErrorState message={story.error.message} onRetry={() => void story.refetch()} />;
  }

  const data = story.data;
  const runIsMissing =
    runId !== null &&
    ((run.error !== null &&
      (runNotFoundCodes.includes(run.error.code) || run.error.statusCode === 404)) ||
      (run.data !== undefined && run.data.storySlug !== slug));

  const continueTo =
    data.activeRunId && data.activeRunId !== runId ? `?run=${data.activeRunId}` : null;
  const startLocked = isContentLevelLocked(start.error);

  let body;
  if (
    (runId === null || runIsMissing) &&
    (startLocked || (data.levelState === 'locked' && !continueTo))
  ) {
    // Por encima del nivel de inglés: sin lectura que continuar, no se puede empezar.
    body = (
      <LevelLockedCard
        level={contentLockedLevel(start.error) ?? unlockLevelFor(data.cefrLevel)}
        backTo="/stories"
        backLabel="Más historias"
      />
    );
  } else if (runId === null || runIsMissing) {
    body = (
      <StoryIntro
        story={data}
        starting={start.isPending}
        onStart={begin}
        continueTo={continueTo}
        canRestart={data.levelState !== 'locked'}
        notice={runIsMissing ? 'No encontramos esa lectura. Empieza una nueva.' : null}
      />
    );
  } else if (run.isPending || (run.error !== null && run.isFetching)) {
    body = <ReaderSkeleton />;
  } else if (run.error) {
    body = <ErrorState message={run.error.message} onRetry={() => void run.refetch()} />;
  } else if (runFinished) {
    body = <RunEnded rereading={start.isPending} onReread={begin} />;
  } else {
    body = (
      <RunGate
        key={`${run.data.id}-${version}`}
        story={data}
        run={run.data}
        resumed={startedRunId !== run.data.id || version > 0}
        rereading={start.isPending}
        onReread={begin}
        onRunFinished={() => setRunFinished(true)}
        onOutOfSync={resync}
      />
    );
  }

  return (
    <section className="flex flex-col gap-6">
      <StoryHeader story={data} />
      {start.error && !startLocked && <AnswerErrorAlert error={start.error} onRetry={begin} />}
      {syncNotice && runId !== null && !runFinished && (
        <p
          role="alert"
          className="rounded-2xl border-2 border-gold-fill/60 bg-gold-fill/10 p-4 font-semibold"
        >
          <span aria-hidden="true">🔄 </span>
          {syncNotice}
        </p>
      )}
      {body}
    </section>
  );
}

type RunGateProps = {
  story: StoryDetailDto;
  run: StoryRunDto;
  resumed: boolean;
  rereading: boolean;
  onReread: () => void;
  onRunFinished: () => void;
  onOutOfSync: (error: ApiError) => void;
};

/**
 * Decide una sola vez, al montar, si la lectura se juega: una abandonada no se puede seguir.
 * Una terminada se muestra con su final (sin resumen, que solo llega al decidir).
 */
function RunGate({ run, ...props }: RunGateProps) {
  const [playable] = useState(run.status === 'active' || run.node.ending !== null);
  if (!playable) return <RunEnded rereading={props.rereading} onReread={props.onReread} />;
  return <StoryReader run={run} {...props} />;
}

function StoryHeader({ story }: { story: StoryDetailDto }) {
  return (
    <header className="flex flex-col gap-3">
      <Link
        to="/stories"
        className="self-start rounded-full font-bold text-primary hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      >
        <span aria-hidden="true">← </span>Historias
      </Link>
      <div className="flex items-center gap-4">
        <span
          aria-hidden="true"
          className="grid size-16 shrink-0 place-items-center rounded-3xl bg-primary/10 text-4xl ring-2 ring-primary/20 sm:size-20 sm:text-5xl"
        >
          {story.cover}
        </span>
        <div className="flex min-w-0 flex-col gap-1.5">
          <p className="flex flex-wrap items-center gap-2 text-sm font-extrabold text-muted">
            <span
              className={`rounded-xl px-2.5 py-0.5 text-xs text-on-primary shadow-[0_2px_0_0_rgb(0_0_0/0.2)] ${levelColorClasses[story.cefrLevel].badge}`}
            >
              <span className="sr-only">Nivel </span>
              {story.cefrLevel}
            </span>
            <span className="tracking-wide uppercase">{dialogueLevelNames[story.cefrLevel]}</span>
            {story.recommended && (
              <span className="rounded-full bg-brand-warm-strong px-2 py-0.5 text-xs text-white">
                Recomendada
              </span>
            )}
            <LevelStateBadge state={story.levelState} level={story.cefrLevel} />
          </p>
          <h1 className="text-3xl leading-tight font-extrabold break-words text-primary">
            {story.title}
          </h1>
        </div>
      </div>
    </header>
  );
}

type StoryIntroProps = {
  story: StoryDetailDto;
  starting: boolean;
  onStart: () => void;
  /** Lectura en curso (`?run=<id>`) para "Continuar"; con ella, empezar pasa a "Empezar de nuevo". */
  continueTo: string | null;
  /** `false` si está bloqueada por nivel de inglés: solo se puede continuar la lectura en curso. */
  canRestart: boolean;
  notice: string | null;
};

function StoryIntro({ story, starting, onStart, continueTo, canRestart, notice }: StoryIntroProps) {
  return (
    <>
      {notice && (
        <p
          role="alert"
          className="rounded-2xl border-2 border-gold-fill/60 bg-gold-fill/10 p-4 font-semibold"
        >
          <span aria-hidden="true">🧭 </span>
          {notice}
        </p>
      )}
      <Card className="flex flex-col gap-5">
        <p className="text-lg leading-relaxed">{story.summaryEs}</p>
        <ul className="flex flex-col gap-2 text-muted">
          <li>
            <span aria-hidden="true">📖 </span>Toca las palabras subrayadas para ver su traducción y
            guardarlas.
          </li>
          <li>
            <span aria-hidden="true">🤔 </span>Responde la pregunta de cada parte: 5 puntos si
            aciertas.
          </li>
          <li>
            <span aria-hidden="true">🧭 </span>Tus decisiones cambian el final: +10 por cada final
            nuevo.
          </li>
        </ul>
        <EndingsFound endings={story.endings} total={story.endingsTotal} headingLevel={2} />
        <div className="flex flex-col gap-3 border-t-2 border-border pt-5 sm:flex-row sm:items-center sm:justify-between">
          {continueTo ? (
            <>
              <p className="font-bold text-primary">
                <span aria-hidden="true">⏸️ </span>Tienes una lectura a medias: sigue donde la
                dejaste.
              </p>
              <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row-reverse">
                <ButtonLink to={continueTo} className="text-lg">
                  Continuar <span aria-hidden="true">→</span>
                </ButtonLink>
                {canRestart && (
                  <Button variant="secondary" onClick={onStart} disabled={starting}>
                    {starting ? 'Preparando…' : 'Empezar de nuevo'}
                  </Button>
                )}
              </div>
            </>
          ) : (
            <>
              <p className="text-sm font-semibold text-muted">
                Cada acierto suma sus puntos al momento.
              </p>
              <Button onClick={onStart} disabled={starting} className="w-full text-lg sm:w-auto">
                {starting
                  ? 'Preparando…'
                  : story.endingsFound > 0
                    ? 'Leer otra vez'
                    : 'Empezar a leer'}
              </Button>
            </>
          )}
        </div>
      </Card>
    </>
  );
}

/** La lectura ya había terminado o se abandonó (al recargar o en otra pestaña). */
function RunEnded({ rereading, onReread }: { rereading: boolean; onReread: () => void }) {
  return (
    <Card role="alert" className="flex flex-col items-center gap-4 text-center">
      <span aria-hidden="true" className="text-5xl">
        📕
      </span>
      <p className="text-lg font-bold">Esta lectura ya terminó.</p>
      <p className="text-muted">Empieza otra para seguir leyendo.</p>
      <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
        <ButtonLink to="/stories" variant="secondary">
          Más historias
        </ButtonLink>
        <Button onClick={onReread} disabled={rereading}>
          {rereading ? 'Preparando…' : 'Leer otra vez'}
        </Button>
      </div>
    </Card>
  );
}

function StoryNotFound() {
  return (
    <Card role="alert" className="flex flex-col items-center gap-4 text-center">
      <span aria-hidden="true" className="text-5xl">
        🧭
      </span>
      <h1 className="text-2xl font-extrabold">No encontramos esta historia</h1>
      <p className="text-muted">Puede que el enlace no sea correcto.</p>
      <ButtonLink to="/stories">Ver historias</ButtonLink>
    </Card>
  );
}

function ReaderSkeleton() {
  return (
    <div aria-busy="true" className="flex flex-col gap-4">
      <span className="sr-only">Cargando la lectura…</span>
      <Skeleton className="h-4 w-40" />
      {Array.from({ length: 4 }, (_, index) => (
        <Skeleton key={index} className="h-6 w-full" />
      ))}
      <Skeleton className="h-6 w-2/3" />
      <Skeleton className="h-40 w-full" />
    </div>
  );
}

function ScreenSkeleton() {
  return (
    <div aria-busy="true" className="flex flex-col gap-6">
      <span className="sr-only">Cargando la historia…</span>
      <Skeleton className="h-5 w-24" />
      <div className="flex items-center gap-4">
        <Skeleton className="size-16 shrink-0 rounded-3xl" />
        <Skeleton className="h-9 w-2/3" />
      </div>
      <Card className="flex flex-col gap-3">
        <Skeleton className="h-6 w-full" />
        <Skeleton className="h-6 w-5/6" />
        <Skeleton className="h-16 w-full" />
      </Card>
    </div>
  );
}
