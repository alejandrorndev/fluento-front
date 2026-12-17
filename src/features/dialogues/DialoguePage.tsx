import { useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import { AnswerErrorAlert } from '@/features/study/parts';
import { contentLockedLevel, isContentLevelLocked, unlockLevelFor } from '@/shared/level';
import { levelColorClasses } from '@/features/vocabulary/labels';
import { Button } from '@/shared/ui/Button';
import { ButtonLink } from '@/shared/ui/ButtonLink';
import { Card } from '@/shared/ui/Card';
import { ErrorState } from '@/shared/ui/ErrorState';
import { LevelLockedCard, LevelStateBadge } from '@/shared/ui/LevelStateBadge';
import { Skeleton } from '@/shared/ui/Skeleton';
import { DialogueErrorCode, type DialogueDetailDto, type DialogueRunDto } from './api';
import { CharacterAvatar } from './ChatBubbles';
import { DialogueChat } from './DialogueChat';
import { categoryIcons, categoryLabels } from './labels';
import { useDialogue, useDialogueRun, useStartDialogueRun } from './queries';
import { Stars } from './Stars';

/**
 * `/dialogues/:slug`: presentación y "Empezar"; la conversación y el resumen van en la misma página.
 * La partida en curso queda en la URL (`?run=<id>`): al recargar se retoma con
 * `GET /dialogue-runs/:id`. Columna de lectura centrada de 720 px como máximo.
 */
export function DialoguePage() {
  const { slug = '' } = useParams();
  return (
    <div className="mx-auto w-full max-w-180">
      <DialogueScreen key={slug} slug={slug} />
    </div>
  );
}

const runNotFoundCodes: string[] = [
  DialogueErrorCode.RunNotFound,
  DialogueErrorCode.ValidationError,
];

function DialogueScreen({ slug }: { slug: string }) {
  const dialogue = useDialogue(slug);
  const [searchParams, setSearchParams] = useSearchParams();
  const runId = searchParams.get('run');
  const run = useDialogueRun(runId);
  const start = useStartDialogueRun(slug);
  /** Sube al volver a pedir la partida: monta de nuevo la conversación con el estado del servidor. */
  const [version, setVersion] = useState(0);
  const [runFinished, setRunFinished] = useState(false);

  const begin = () => {
    start.mutate(undefined, {
      onSuccess: (created) => {
        setRunFinished(false);
        setSearchParams({ run: created.id }, { replace: true });
      },
    });
  };

  const resync = () => {
    void run.refetch().then(() => setVersion((value) => value + 1));
  };

  const isRetrying = dialogue.error !== null && dialogue.isFetching;
  if (dialogue.isPending || isRetrying) return <ScreenSkeleton />;
  if (dialogue.error) {
    if (dialogue.error.code === DialogueErrorCode.NotFound || dialogue.error.statusCode === 404) {
      return <DialogueNotFound />;
    }
    return <ErrorState message={dialogue.error.message} onRetry={() => void dialogue.refetch()} />;
  }

  const data = dialogue.data;
  const runIsMissing =
    runId !== null &&
    ((run.error !== null && runNotFoundCodes.includes(run.error.code)) ||
      (run.data !== undefined && run.data.dialogueSlug !== slug));

  const continueTo =
    data.activeRunId && data.activeRunId !== runId ? `?run=${data.activeRunId}` : null;
  const startLocked = isContentLevelLocked(start.error);

  let body;
  if (
    (runId === null || runIsMissing) &&
    (startLocked || (data.levelState === 'locked' && !continueTo))
  ) {
    // Por encima del nivel de inglés: sin partida que continuar, no se puede empezar.
    body = (
      <LevelLockedCard
        level={contentLockedLevel(start.error) ?? unlockLevelFor(data.cefrLevel)}
        backTo="/dialogues"
        backLabel="Más diálogos"
      />
    );
  } else if (runId === null || runIsMissing) {
    body = (
      <DialogueIntro
        dialogue={data}
        starting={start.isPending}
        onStart={begin}
        continueTo={continueTo}
        canRestart={data.levelState !== 'locked'}
        notice={runIsMissing ? 'No encontramos esa partida. Empieza una nueva.' : null}
      />
    );
  } else if (run.isPending || (run.error !== null && run.isFetching)) {
    body = <ChatSkeleton />;
  } else if (run.error) {
    body = <ErrorState message={run.error.message} onRetry={() => void run.refetch()} />;
  } else if (runFinished) {
    body = <RunEnded repeating={start.isPending} onRepeat={begin} />;
  } else {
    body = (
      <RunGate
        key={`${run.data.id}-${version}`}
        dialogue={data}
        run={run.data}
        repeating={start.isPending}
        onRepeat={begin}
        onRunFinished={() => setRunFinished(true)}
        onOutOfSync={resync}
      />
    );
  }

  return (
    <section className="flex flex-col gap-6">
      <DialogueHeader dialogue={data} />
      {start.error && !startLocked && <AnswerErrorAlert error={start.error} onRetry={begin} />}
      {body}
    </section>
  );
}

type RunGateProps = {
  dialogue: DialogueDetailDto;
  run: DialogueRunDto;
  repeating: boolean;
  onRepeat: () => void;
  onRunFinished: () => void;
  onOutOfSync: () => void;
};

/**
 * Decide una sola vez, al montar, si la partida se juega o ya había terminado: después la
 * conversación lleva su propio estado aunque la caché cambie al terminar.
 */
function RunGate({ run, ...props }: RunGateProps) {
  const [wasActive] = useState(run.status === 'active');
  if (!wasActive) return <RunEnded repeating={props.repeating} onRepeat={props.onRepeat} />;
  return <DialogueChat run={run} {...props} />;
}

function DialogueHeader({ dialogue }: { dialogue: DialogueDetailDto }) {
  return (
    <header className="flex flex-col gap-2">
      <Link
        to="/dialogues"
        className="self-start rounded-full font-bold text-primary hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      >
        <span aria-hidden="true">← </span>Diálogos
      </Link>
      <p className="flex flex-wrap items-center gap-2 text-sm font-extrabold tracking-wide text-muted uppercase">
        <span
          className={`rounded-xl px-2.5 py-0.5 text-xs text-on-primary normal-case shadow-[0_2px_0_0_rgb(0_0_0/0.2)] ${levelColorClasses[dialogue.cefrLevel].badge}`}
        >
          <span className="sr-only">Nivel </span>
          {dialogue.cefrLevel}
        </span>
        <span>
          <span aria-hidden="true">{categoryIcons[dialogue.category]} </span>
          {categoryLabels[dialogue.category]}
        </span>
        {dialogue.recommended && (
          <span className="rounded-full bg-brand-warm-strong px-2 py-0.5 text-xs text-white normal-case">
            Recomendado
          </span>
        )}
        <LevelStateBadge
          state={dialogue.levelState}
          level={dialogue.cefrLevel}
          className="tracking-normal normal-case"
        />
      </p>
      <h1 className="text-3xl font-extrabold break-words text-primary">{dialogue.title}</h1>
    </header>
  );
}

type DialogueIntroProps = {
  dialogue: DialogueDetailDto;
  starting: boolean;
  onStart: () => void;
  /** Partida en curso (`?run=<id>`) para "Continuar"; con ella, "Empezar" pasa a "Empezar de nuevo". */
  continueTo: string | null;
  /** `false` si está bloqueado por nivel de inglés: solo se puede continuar la partida en curso. */
  canRestart: boolean;
  notice: string | null;
};

function DialogueIntro({
  dialogue,
  starting,
  onStart,
  continueTo,
  canRestart,
  notice,
}: DialogueIntroProps) {
  const { character } = dialogue;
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
        <div className="flex items-center gap-4">
          <CharacterAvatar
            character={character}
            className="size-16 text-4xl sm:size-20 sm:text-5xl"
          />
          <div className="flex min-w-0 flex-col">
            <p className="text-xl font-extrabold break-words">{character.name}</p>
            <p className="font-semibold text-muted">{character.roleEs}</p>
          </div>
        </div>
        <p className="text-lg">{dialogue.summaryEs}</p>
        <p className="flex items-start gap-2 rounded-2xl border-2 border-primary/30 bg-primary/5 p-4">
          <span aria-hidden="true" className="text-xl">
            🎯
          </span>
          <span className="min-w-0 break-words">
            <span className="font-extrabold text-primary">Objetivo: </span>
            {dialogue.goalEs}
          </span>
        </p>
        <div className="flex flex-col items-center gap-4 border-t-2 border-border pt-5 text-center sm:flex-row sm:text-left">
          <div className="flex flex-1 flex-col gap-1">
            {dialogue.bestStars !== null ? (
              <p className="flex flex-wrap items-center justify-center gap-2 font-bold sm:justify-start">
                Tu mejor resultado:
                <Stars count={dialogue.bestStars} label={`${dialogue.bestStars} de 3 estrellas`} />
              </p>
            ) : (
              <p className="font-bold">Elige la mejor respuesta en cada turno.</p>
            )}
            <p className="text-sm text-muted">
              Mejor: 5 puntos · Aceptable: 2 · Primera vez completado: +10.
            </p>
            {continueTo && (
              <p className="font-bold text-primary">
                <span aria-hidden="true">⏸️ </span>Tienes una partida a medias: sigue donde la
                dejaste.
              </p>
            )}
          </div>
          {continueTo ? (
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
          ) : (
            <Button onClick={onStart} disabled={starting} className="w-full text-lg sm:w-auto">
              {starting ? 'Preparando…' : 'Empezar'}
            </Button>
          )}
        </div>
      </Card>
    </>
  );
}

/** La partida ya había terminado (al recargar o en otra pestaña): no hay turno que jugar. */
function RunEnded({ repeating, onRepeat }: { repeating: boolean; onRepeat: () => void }) {
  return (
    <Card role="alert" className="flex flex-col items-center gap-4 text-center">
      <span aria-hidden="true" className="text-5xl">
        🏁
      </span>
      <p className="text-lg font-bold">Esta partida ya terminó.</p>
      <p className="text-muted">Empieza otra para volver a conversar.</p>
      <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
        <ButtonLink to="/dialogues" variant="secondary">
          Más diálogos
        </ButtonLink>
        <Button onClick={onRepeat} disabled={repeating}>
          {repeating ? 'Preparando…' : 'Repetir'}
        </Button>
      </div>
    </Card>
  );
}

function DialogueNotFound() {
  return (
    <Card role="alert" className="flex flex-col items-center gap-4 text-center">
      <span aria-hidden="true" className="text-5xl">
        🧭
      </span>
      <h1 className="text-2xl font-extrabold">No encontramos este diálogo</h1>
      <p className="text-muted">Puede que el enlace no sea correcto.</p>
      <ButtonLink to="/dialogues">Ver diálogos</ButtonLink>
    </Card>
  );
}

function ChatSkeleton() {
  return (
    <div aria-busy="true" className="flex flex-col gap-4">
      <span className="sr-only">Cargando la conversación…</span>
      <Skeleton className="h-16 w-full" />
      <div className="flex items-end gap-3">
        <Skeleton className="size-11 shrink-0 rounded-full" />
        <Skeleton className="h-20 w-2/3" />
      </div>
      {Array.from({ length: 3 }, (_, index) => (
        <Skeleton key={index} className="h-16 w-full" />
      ))}
    </div>
  );
}

function ScreenSkeleton() {
  return (
    <div aria-busy="true" className="flex flex-col gap-6">
      <span className="sr-only">Cargando el diálogo…</span>
      <Skeleton className="h-5 w-24" />
      <Skeleton className="h-9 w-2/3" />
      <Card className="flex flex-col gap-3">
        <Skeleton className="h-16 w-1/2" />
        <Skeleton className="h-6 w-full" />
        <Skeleton className="h-16 w-full" />
      </Card>
    </div>
  );
}
