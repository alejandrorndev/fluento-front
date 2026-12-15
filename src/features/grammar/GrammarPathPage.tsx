import { Link } from 'react-router';
import { levelColorClasses } from '@/features/vocabulary/labels';
import type { CefrLevel } from '@/features/vocabulary/api';
import { Card } from '@/shared/ui/Card';
import { ErrorState } from '@/shared/ui/ErrorState';
import { Skeleton } from '@/shared/ui/Skeleton';
import type { GrammarLessonSummaryDto } from './api';
import { grammarLevelNames, scoreLabel } from './labels';
import { useGrammarLessons } from './queries';

/**
 * `/grammar`: camino de lecciones agrupadas por nivel. Una columna centrada; cuando el contenido
 * mide ≥ 896 px, un camino por nivel en tres columnas.
 */
export function GrammarPathPage() {
  const lessons = useGrammarLessons();
  const isRetrying = lessons.error !== null && lessons.isFetching;

  let content;
  if (lessons.isPending || isRetrying) {
    content = <PathSkeleton />;
  } else if (lessons.error) {
    content = <ErrorState message={lessons.error.message} onRetry={() => void lessons.refetch()} />;
  } else {
    content = <LessonPath lessons={lessons.data} />;
  }

  const passed = lessons.data?.filter((lesson) => lesson.status === 'passed').length ?? 0;
  const total = lessons.data?.length ?? 0;

  return (
    <section className="@container flex flex-col gap-6">
      <header className="flex flex-col gap-2">
        <h1 className="text-3xl font-extrabold text-primary">Gramática</h1>
        <p className="text-muted">
          Lecciones cortas con explicación en español y 10 ejercicios. Aprueba con 70 % para abrir
          la siguiente.
        </p>
        {total > 0 && (
          <p className="font-bold">
            <span aria-hidden="true">✅ </span>
            {passed} de {total} aprobadas
          </p>
        )}
      </header>
      {content}
    </section>
  );
}

function groupByLevel(lessons: GrammarLessonSummaryDto[]) {
  const groups = new Map<CefrLevel, GrammarLessonSummaryDto[]>();
  for (const lesson of [...lessons].sort((a, b) => a.order - b.order)) {
    const group = groups.get(lesson.cefrLevel) ?? [];
    group.push(lesson);
    groups.set(lesson.cefrLevel, group);
  }
  return [...groups.entries()];
}

function LessonPath({ lessons }: { lessons: GrammarLessonSummaryDto[] }) {
  return (
    <div className="mx-auto grid w-full max-w-180 gap-8 @4xl:max-w-none @4xl:grid-cols-3 @4xl:gap-6">
      {groupByLevel(lessons).map(([level, group]) => (
        <section
          key={level}
          aria-labelledby={`grammar-level-${level}`}
          className="flex min-w-0 flex-col gap-4"
        >
          <h2
            id={`grammar-level-${level}`}
            className="flex items-center gap-2 text-xl font-extrabold"
          >
            <span
              className={`rounded-xl px-2.5 py-0.5 text-base text-on-primary shadow-[0_2px_0_0_rgb(0_0_0/0.2)] ${levelColorClasses[level].badge}`}
            >
              <span className="sr-only">Nivel </span>
              {level}
            </span>
            {grammarLevelNames[level]}
          </h2>
          <ol className="flex flex-col">
            {group.map((lesson, index) => (
              <PathStep key={lesson.slug} lesson={lesson} isLast={index === group.length - 1} />
            ))}
          </ol>
        </section>
      ))}
    </div>
  );
}

const nodeClasses = {
  locked: 'border-border bg-background text-muted',
  available: 'border-primary bg-primary text-on-primary shadow-[0_3px_0_0_rgb(0_0_0/0.2)]',
  passed: 'border-success-strong bg-success-strong text-on-primary',
} as const;

/** Triángulo de "disponible" en SVG: el carácter ▶ se pinta como emoji azul en Windows. */
function PlayIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 12 12" aria-hidden="true" className={className} fill="currentColor">
      <path d="M3 1.8v8.4a.8.8 0 0 0 1.2.7l7-4.2a.8.8 0 0 0 0-1.4l-7-4.2A.8.8 0 0 0 3 1.8Z" />
    </svg>
  );
}

const nodeIcons = {
  locked: '🔒',
  available: <PlayIcon className="ml-0.5 size-4" />,
  passed: '✓',
} as const;

/** Paso del camino: nodo con el estado, línea hacia el siguiente y tarjeta de la lección. */
function PathStep({ lesson, isLast }: { lesson: GrammarLessonSummaryDto; isLast: boolean }) {
  const { status } = lesson;
  return (
    <li className="relative flex gap-3 pb-4 last:pb-0 sm:gap-4">
      {!isLast && (
        <span
          aria-hidden="true"
          className={`absolute top-12 bottom-0 left-[1.375rem] w-1 rounded-full ${
            status === 'passed' ? 'bg-success' : 'bg-border'
          }`}
        />
      )}
      <span
        aria-hidden="true"
        className={`relative z-10 grid size-12 shrink-0 place-items-center rounded-full border-4 text-lg font-extrabold ${nodeClasses[status]} ${
          status === 'available' ? 'motion-safe:animate-pop' : ''
        }`}
      >
        {nodeIcons[status]}
      </span>
      <LessonStepCard lesson={lesson} />
    </li>
  );
}

function LessonStepCard({ lesson }: { lesson: GrammarLessonSummaryDto }) {
  const body = (
    <>
      <span className="text-xs font-extrabold tracking-wide text-muted uppercase">
        Lección {lesson.order}
      </span>
      <span className="text-lg leading-snug font-extrabold break-words">{lesson.title}</span>
      <span className="text-sm text-muted">{lesson.summaryEs}</span>
      <StatusLine lesson={lesson} />
    </>
  );

  if (lesson.status === 'locked') {
    return (
      <div
        aria-label={`Lección ${lesson.order}: ${lesson.title}. Bloqueada: aprueba la lección anterior.`}
        role="group"
        className="flex min-w-0 flex-1 flex-col gap-1 rounded-3xl border-2 border-dashed border-border bg-surface/60 p-4 opacity-80"
      >
        {body}
      </div>
    );
  }

  return (
    <Link
      to={`/grammar/${lesson.slug}`}
      className={`flex min-w-0 flex-1 flex-col gap-1 rounded-3xl border-2 bg-surface p-4 shadow-[0_4px_0_0_var(--border)] transition hover:-translate-y-0.5 hover:border-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary active:translate-y-0.5 active:shadow-none motion-reduce:transition-none motion-reduce:hover:translate-y-0 ${
        lesson.status === 'available' ? 'border-primary' : 'border-success/50'
      }`}
    >
      {body}
    </Link>
  );
}

function StatusLine({ lesson }: { lesson: GrammarLessonSummaryDto }) {
  if (lesson.status === 'locked') {
    return (
      <span className="mt-1 text-sm font-bold text-muted">
        <span aria-hidden="true">🔒 </span>Aprueba la lección anterior
      </span>
    );
  }
  if (lesson.openAttemptId) {
    return (
      <span className="mt-1 inline-flex items-center gap-1.5 text-sm font-bold text-primary">
        <PlayIcon className="size-3 shrink-0" />
        Intento a medias · Continuar
      </span>
    );
  }
  if (lesson.status === 'passed') {
    return (
      <span className="mt-1 text-sm font-bold text-success-strong">
        <span aria-hidden="true">✅ </span>Aprobada
        {lesson.bestScore !== null && ` · Mejor: ${scoreLabel(lesson.bestScore, lesson.total)}`}
      </span>
    );
  }
  return (
    <span className="mt-1 inline-flex items-center gap-1.5 text-sm font-bold text-primary">
      <PlayIcon className="size-3 shrink-0" />
      {lesson.bestScore !== null
        ? `Disponible · Mejor: ${scoreLabel(lesson.bestScore, lesson.total)}`
        : 'Disponible'}
    </span>
  );
}

function PathSkeleton() {
  return (
    <div aria-busy="true" className="mx-auto flex w-full max-w-180 flex-col gap-4">
      <span className="sr-only">Cargando las lecciones…</span>
      {Array.from({ length: 4 }, (_, index) => (
        <div key={index} className="flex gap-4">
          <Skeleton className="size-12 shrink-0 rounded-full" />
          <Card className="flex flex-1 flex-col gap-2">
            <Skeleton className="h-4 w-20" />
            <Skeleton className="h-6 w-2/3" />
          </Card>
        </div>
      ))}
    </div>
  );
}
