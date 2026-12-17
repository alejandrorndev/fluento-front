import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { AnswerErrorAlert } from '@/features/study/parts';
import { levelColorClasses } from '@/features/vocabulary/labels';
import { contentLockedLevel, isContentLevelLocked, unlockLevelFor } from '@/shared/level';
import { Button } from '@/shared/ui/Button';
import { ButtonLink } from '@/shared/ui/ButtonLink';
import { Card } from '@/shared/ui/Card';
import { ErrorState } from '@/shared/ui/ErrorState';
import { LevelLockedCard } from '@/shared/ui/LevelStateBadge';
import { useSound } from '@/shared/sound';
import { Skeleton } from '@/shared/ui/Skeleton';
import {
  GrammarErrorCode,
  type GrammarAttemptDto,
  type GrammarAttemptResultDto,
  type GrammarLessonDto,
} from './api';
import { GrammarPractice } from './GrammarPractice';
import { GrammarResults } from './GrammarResults';
import { grammarLevelNames, scoreLabel } from './labels';
import { LessonExplanation } from './LessonExplanation';
import {
  useGrammarLesson,
  useGrammarLessons,
  useResumeGrammarAttempt,
  useStartGrammarAttempt,
  useSubmitGrammarAttempt,
} from './queries';

/**
 * `/grammar/:slug`: explicación y "Practicar"; la práctica y el resultado se muestran en la misma
 * página. La clave reinicia el estado al pasar a otra lección ("Siguiente lección").
 * Columna de lectura centrada de 720 px como máximo.
 */
export function GrammarLessonPage() {
  const { slug = '' } = useParams();
  return (
    <div className="mx-auto w-full max-w-180">
      <GrammarLesson key={slug} slug={slug} />
    </div>
  );
}

type Mode =
  | { kind: 'lesson' }
  /** `version` cambia al volver a traer el mismo intento: la práctica se monta de nuevo. */
  | { kind: 'practice'; attempt: GrammarAttemptDto; version: number }
  | { kind: 'results'; attempt: GrammarAttemptDto; result: GrammarAttemptResultDto };

function GrammarLesson({ slug }: { slug: string }) {
  const lesson = useGrammarLesson(slug);
  const lessons = useGrammarLessons();
  const [mode, setMode] = useState<Mode>({ kind: 'lesson' });
  const start = useStartGrammarAttempt(slug);
  const resume = useResumeGrammarAttempt();
  const submit = useSubmitGrammarAttempt();
  const [submittedElsewhere, setSubmittedElsewhere] = useState(false);
  const play = useSound();
  const isRetrying = lesson.error !== null && lesson.isFetching;

  // La práctica y el resultado siguen en pantalla aunque la lección se esté volviendo a pedir.
  if (mode.kind === 'lesson') {
    if (lesson.isPending || isRetrying) return <LessonSkeleton />;
    if (lesson.error) {
      if (isContentLevelLocked(lesson.error)) {
        return <LevelLocked level={contentLockedLevel(lesson.error)} />;
      }
      if (lesson.error.code === GrammarErrorCode.LessonLocked) return <LessonLocked />;
      if (
        lesson.error.code === GrammarErrorCode.LessonNotFound ||
        lesson.error.statusCode === 404
      ) {
        return <LessonNotFound />;
      }
      return <ErrorState message={lesson.error.message} onRetry={() => void lesson.refetch()} />;
    }
  }

  const openPractice = (attempt: GrammarAttemptDto) => {
    setMode((current) => ({
      kind: 'practice',
      attempt,
      version: current.kind === 'practice' ? current.version + 1 : 0,
    }));
    window.scrollTo?.({ top: 0 });
  };

  /** "Practicar" o "Repetir" (si había un intento abierto, el back devuelve ese). */
  const practice = () => {
    submit.reset();
    resume.reset();
    setSubmittedElsewhere(false);
    start.mutate(undefined, { onSuccess: openPractice });
  };

  /** "Continuar": el intento abierto con sus respuestas guardadas. Si ya no existe, uno nuevo. */
  const continueAttempt = (attemptId: string) => {
    submit.reset();
    setSubmittedElsewhere(false);
    resume.mutate(attemptId, {
      onSuccess: openPractice,
      onError: (error) => {
        if (error.code === GrammarErrorCode.AttemptNotFound) practice();
      },
    });
  };

  const finish = (attempt: GrammarAttemptDto) => {
    submit.mutate(attempt.id, {
      onSuccess: (result) => {
        setMode({ kind: 'results', attempt, result });
        // Aparece el resultado: `perfect` sin ningún fallo, si no `complete` (apruebe o no).
        play(result.score === result.total ? 'perfect' : 'complete');
        window.scrollTo?.({ top: 0 });
      },
    });
  };

  /** La recién desbloqueada o, si ya estaba abierta, la que sigue en el camino. */
  const nextLessonAfter = (result: GrammarAttemptResultDto) => {
    if (result.unlockedLesson) return result.unlockedLesson;
    const current = lessons.data?.find((item) => item.slug === slug);
    const next = current && lessons.data?.find((item) => item.order === current.order + 1);
    return next && next.status !== 'locked' ? { slug: next.slug, title: next.title } : null;
  };

  const data = lesson.data;
  // 403 por nivel de inglés al empezar: la lección quedó por encima del nivel (p. ej. lo bajó).
  if (mode.kind === 'lesson' && isContentLevelLocked(start.error)) {
    return (
      <LevelLocked
        level={contentLockedLevel(start.error) ?? (data ? unlockLevelFor(data.cefrLevel) : null)}
      />
    );
  }
  // Bloqueada por nivel de inglés: el detalle llega (200) con `levelState: 'locked'`. Sin intento
  // abierto, candado; con uno abierto, se deja continuar (el 403 solo llega al crear uno nuevo).
  if (mode.kind === 'lesson' && data?.levelState === 'locked' && !data.openAttemptId) {
    return <LevelLocked level={unlockLevelFor(data.cefrLevel)} />;
  }
  const startError = start.error?.code === GrammarErrorCode.LessonLocked ? null : start.error;
  const resumeError =
    resume.error?.code === GrammarErrorCode.AttemptNotFound ? null : (resume.error ?? null);
  const preparing = start.isPending || resume.isPending;
  const openAttemptId = data?.openAttemptId ?? null;

  return (
    <section className="flex flex-col gap-6">
      <LessonHeader lesson={data} />
      {mode.kind === 'practice' ? (
        submittedElsewhere || submit.error?.code === GrammarErrorCode.AttemptSubmitted ? (
          <AlreadySubmitted repeating={start.isPending} onRepeat={practice} />
        ) : (
          <>
            {resumeError && (
              <AnswerErrorAlert
                error={resumeError}
                onRetry={() => continueAttempt(mode.attempt.id)}
              />
            )}
            <GrammarPractice
              key={`${mode.attempt.id}:${mode.version}`}
              attempt={mode.attempt}
              lesson={data}
              onFinish={() => finish(mode.attempt)}
              finishing={submit.isPending}
              finishError={submit.error}
              onSubmittedElsewhere={() => setSubmittedElsewhere(true)}
              onReload={() => continueAttempt(mode.attempt.id)}
            />
          </>
        )
      ) : mode.kind === 'results' ? (
        <>
          {startError && <AnswerErrorAlert error={startError} onRetry={practice} />}
          <GrammarResults
            attempt={mode.attempt}
            result={mode.result}
            nextLesson={nextLessonAfter(mode.result)}
            repeating={start.isPending}
            onRepeat={practice}
          />
        </>
      ) : data ? (
        <>
          <Card>
            <LessonExplanation lesson={data} />
          </Card>
          {startError && <AnswerErrorAlert error={startError} onRetry={practice} />}
          {resumeError && openAttemptId && (
            <AnswerErrorAlert error={resumeError} onRetry={() => continueAttempt(openAttemptId)} />
          )}
          <Card className="flex flex-col items-center gap-3 text-center sm:flex-row sm:text-left">
            <div className="flex flex-1 flex-col gap-1">
              <p className="text-xl font-bold">
                <span aria-hidden="true">✍️ </span>
                {data.total} ejercicios
              </p>
              <p className="text-muted">
                {openAttemptId
                  ? 'Tienes un intento a medias: lo que respondiste y sus puntos ya están guardados.'
                  : data.bestScore !== null
                    ? `Tu mejor puntaje: ${scoreLabel(data.bestScore, data.total)}.`
                    : 'Aprueba con 70 % para abrir la siguiente lección.'}
              </p>
            </div>
            <Button
              onClick={openAttemptId ? () => continueAttempt(openAttemptId) : practice}
              disabled={preparing}
              className="w-full text-lg sm:w-auto"
            >
              {preparing ? 'Preparando…' : openAttemptId ? 'Continuar' : 'Practicar'}
            </Button>
          </Card>
        </>
      ) : null}
    </section>
  );
}

function LessonHeader({ lesson }: { lesson: GrammarLessonDto | undefined }) {
  return (
    <header className="flex flex-col gap-2">
      <Link
        to="/grammar"
        className="self-start rounded-full font-bold text-primary hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      >
        <span aria-hidden="true">← </span>Lecciones
      </Link>
      {lesson && (
        <>
          <p className="flex flex-wrap items-center gap-2 text-sm font-extrabold tracking-wide text-muted uppercase">
            <span
              className={`rounded-xl px-2.5 py-0.5 text-xs text-on-primary normal-case shadow-[0_2px_0_0_rgb(0_0_0/0.2)] ${levelColorClasses[lesson.cefrLevel].badge}`}
            >
              <span className="sr-only">Nivel </span>
              {lesson.cefrLevel}
            </span>
            Lección {lesson.order}
            {grammarLevelNames[lesson.cefrLevel] && ` · ${grammarLevelNames[lesson.cefrLevel]}`}
            {lesson.status === 'passed' && (
              <span className="rounded-full bg-success/15 px-2 py-0.5 text-xs text-success-strong normal-case">
                <span aria-hidden="true">✅ </span>Aprobada
              </span>
            )}
          </p>
          <h1 className="text-3xl font-extrabold break-words text-primary">{lesson.title}</h1>
          <p className="text-lg text-muted">{lesson.summaryEs}</p>
        </>
      )}
    </header>
  );
}

function LessonLocked() {
  return (
    <Card role="alert" className="flex flex-col items-center gap-4 text-center">
      <span aria-hidden="true" className="text-5xl">
        🔒
      </span>
      <h1 className="text-2xl font-extrabold">Esta lección está bloqueada</h1>
      <p className="text-muted">Aprueba la lección anterior para abrirla.</p>
      <ButtonLink to="/grammar">Ver lecciones</ButtonLink>
    </Card>
  );
}

/**
 * Lección de un nivel de inglés por encima del usuario (`levelState: 'locked'` en el detalle o 403
 * `CONTENT_LEVEL_LOCKED` al empezar).
 */
function LevelLocked({ level }: { level: string | null }) {
  return <LevelLockedCard level={level} backTo="/grammar" backLabel="Ver lecciones" titleAs="h1" />;
}

function LessonNotFound() {
  return (
    <Card role="alert" className="flex flex-col items-center gap-4 text-center">
      <span aria-hidden="true" className="text-5xl">
        🧭
      </span>
      <h1 className="text-2xl font-extrabold">No encontramos esta lección</h1>
      <p className="text-muted">Puede que el enlace no sea correcto.</p>
      <ButtonLink to="/grammar">Ver lecciones</ButtonLink>
    </Card>
  );
}

/** El intento ya se había terminado (p. ej. en otra pestaña): no hay resultado que mostrar aquí. */
function AlreadySubmitted({ repeating, onRepeat }: { repeating: boolean; onRepeat: () => void }) {
  return (
    <Card role="alert" className="flex flex-col items-center gap-4 text-center">
      <p className="text-lg font-bold">Este intento ya se había terminado.</p>
      <p className="text-muted">Empieza otro para volver a practicar.</p>
      <Button onClick={onRepeat} disabled={repeating}>
        {repeating ? 'Preparando…' : 'Repetir'}
      </Button>
    </Card>
  );
}

function LessonSkeleton() {
  return (
    <div aria-busy="true" className="flex flex-col gap-6">
      <span className="sr-only">Cargando la lección…</span>
      <Skeleton className="h-5 w-24" />
      <Skeleton className="h-9 w-2/3" />
      <Card className="flex flex-col gap-3">
        <Skeleton className="h-6 w-1/3" />
        <Skeleton className="h-20 w-full" />
        <Skeleton className="h-32 w-full" />
      </Card>
    </div>
  );
}
