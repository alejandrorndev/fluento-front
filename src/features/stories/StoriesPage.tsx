import { Link } from 'react-router';
import { ContinueLink, ContinueSlot } from '@/features/dialogues/ContinueLink';
import { dialogueLevelNames } from '@/features/dialogues/labels';
import { levelColorClasses } from '@/features/vocabulary/labels';
import type { CefrLevel } from '@/features/vocabulary/api';
import { Card } from '@/shared/ui/Card';
import { ErrorState } from '@/shared/ui/ErrorState';
import { unlockLevelFor, unlockText } from '@/shared/level';
import { LevelStateBadge } from '@/shared/ui/LevelStateBadge';
import { Skeleton } from '@/shared/ui/Skeleton';
import type { StorySummaryDto } from './api';
import { useStories } from './queries';

/**
 * Rejilla de tarjetas según el ancho del contenido (consulta de contenedor `historias`, como el
 * Inicio): una columna en celular, dos desde 36rem (tablet) y tres desde 56rem (escritorio con el
 * menú lateral). Las filas estiran las tarjetas a igual alto y el pie queda abajo con `mt-auto`.
 */
const STORY_GRID =
  'grid gap-4 @xl/historias:grid-cols-2 @4xl/historias:grid-cols-3 @4xl/historias:gap-5';

/**
 * `/stories`: tarjetas agrupadas por nivel (y por `order` dentro de cada nivel), en `STORY_GRID`.
 */
export function StoriesPage() {
  const stories = useStories();
  const isRetrying = stories.error !== null && stories.isFetching;

  const all = stories.data ?? [];
  const endingsFound = all.reduce((sum, story) => sum + story.endingsFound, 0);
  const endingsTotal = all.reduce((sum, story) => sum + story.endingsTotal, 0);

  let content;
  if (stories.isPending || isRetrying) {
    content = <ListSkeleton />;
  } else if (stories.error) {
    content = <ErrorState message={stories.error.message} onRetry={() => void stories.refetch()} />;
  } else if (all.length === 0) {
    content = (
      <Card className="flex flex-col items-center gap-2 text-center">
        <span aria-hidden="true" className="text-4xl">
          📚
        </span>
        <p className="text-lg font-bold">Aún no hay historias.</p>
        <p className="text-muted">Vuelve pronto: estamos escribiendo los primeros relatos.</p>
      </Card>
    );
  } else {
    content = <StoryGroups stories={all} />;
  }

  return (
    <section className="@container/historias flex flex-col gap-6">
      <header className="flex flex-col gap-2">
        <h1 className="text-3xl font-extrabold text-primary">Historias</h1>
        <p className="max-w-prose text-muted">
          Lee relatos cortos en inglés, toca las palabras marcadas para ver su traducción y decide
          qué pasa: cada decisión lleva a un final distinto.
        </p>
        {all.length > 0 && (
          <p className="font-bold">
            <span aria-hidden="true">🗝️ </span>
            {endingsFound} de {endingsTotal} finales descubiertos
          </p>
        )}
      </header>
      {content}
    </section>
  );
}

function groupByLevel(stories: StorySummaryDto[]) {
  const groups = new Map<CefrLevel, StorySummaryDto[]>();
  const levels = Object.keys(levelColorClasses) as CefrLevel[];
  const sorted = [...stories].sort(
    (a, b) => levels.indexOf(a.cefrLevel) - levels.indexOf(b.cefrLevel) || a.order - b.order,
  );
  for (const story of sorted) {
    const group = groups.get(story.cefrLevel) ?? [];
    group.push(story);
    groups.set(story.cefrLevel, group);
  }
  return [...groups.entries()];
}

function StoryGroups({ stories }: { stories: StorySummaryDto[] }) {
  return (
    <div className="flex flex-col gap-8">
      {groupByLevel(stories).map(([level, group]) => (
        <section
          key={level}
          aria-labelledby={`story-level-${level}`}
          className="flex min-w-0 flex-col gap-4"
        >
          <h2
            id={`story-level-${level}`}
            className="flex items-center gap-2 text-xl font-extrabold"
          >
            <span
              className={`rounded-xl px-2.5 py-0.5 text-base text-on-primary shadow-[0_2px_0_0_rgb(0_0_0/0.2)] ${levelColorClasses[level].badge}`}
            >
              <span className="sr-only">Nivel </span>
              {level}
            </span>
            {dialogueLevelNames[level]}
          </h2>
          <ul className={STORY_GRID}>
            {group.map((story) => (
              <li key={story.slug} className="relative flex min-w-0">
                <StoryCard story={story} />
                {story.activeRunId && (
                  <ContinueLink
                    to={`/stories/${story.slug}?run=${story.activeRunId}`}
                    title={story.title}
                  />
                )}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

const allEndingsFound = (story: StorySummaryDto) =>
  story.endingsTotal > 0 && story.endingsFound >= story.endingsTotal;

/**
 * "El portátil perdido, A2, recomendada, 1 de 4 finales" (y "todos descubiertos" al completarla,
 * "lectura en curso" si hay una que se puede continuar).
 */
function storyCardLabel(story: StorySummaryDto) {
  const parts = [story.title, story.cefrLevel];
  if (story.recommended) parts.push('recomendada');
  if (story.levelState === 'challenge') parts.push('reto');
  if (story.levelState === 'locked') {
    parts.push(unlockText(unlockLevelFor(story.cefrLevel), { lowercase: true }));
  }
  parts.push(`${story.endingsFound} de ${story.endingsTotal} finales`);
  if (allEndingsFound(story)) parts.push('todos descubiertos');
  if (story.activeRunId) parts.push('lectura en curso');
  return parts.join(', ');
}

function StoryCard({ story }: { story: StorySummaryDto }) {
  const { recommended, endingsFound, endingsTotal } = story;
  const complete = allEndingsFound(story);
  const shape = `relative flex min-w-0 flex-1 flex-col gap-3 overflow-hidden rounded-3xl border-2 bg-surface p-4 pt-5 sm:p-5 sm:pt-6 ${
    complete ? 'border-gold-fill/80' : recommended ? 'border-primary/60' : 'border-border'
  }`;
  const content = (
    <>
      {(recommended || complete) && (
        <span
          aria-hidden="true"
          className={`absolute inset-x-0 top-0 h-1.5 ${complete ? 'bg-gold-fill' : 'bg-brand-warm'}`}
        />
      )}
      <div className="flex items-start gap-3">
        <span
          aria-hidden="true"
          className="grid size-14 shrink-0 place-items-center rounded-2xl bg-primary/10 text-3xl ring-2 ring-primary/20"
        >
          {story.cover}
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className={`rounded-full px-2 py-0.5 text-xs font-extrabold text-on-primary ${levelColorClasses[story.cefrLevel].badge}`}
            >
              {story.cefrLevel}
            </span>
            {recommended && (
              <span className="rounded-full bg-brand-warm-strong px-2 py-0.5 text-xs font-extrabold text-white">
                Recomendada
              </span>
            )}
            <LevelStateBadge state={story.levelState} level={story.cefrLevel} />
          </div>
          <span className="text-lg leading-snug font-extrabold break-words">{story.title}</span>
        </div>
      </div>
      <span className="text-sm text-muted">{story.summaryEs}</span>
      <span className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t-2 border-border pt-3">
        <span className="flex items-center gap-2 text-sm font-bold">
          Finales {endingsFound}/{endingsTotal}
          <EndingDots found={endingsFound} total={endingsTotal} />
        </span>
        {complete ? (
          <span className="animate-pop rounded-full bg-gold-fill/20 px-2.5 py-0.5 text-sm font-extrabold text-gold ring-2 ring-gold-fill/60 motion-reduce:animate-none">
            <span aria-hidden="true">🗝️ </span>¡Todos!
          </span>
        ) : (
          endingsFound === 0 &&
          !story.activeRunId && (
            <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-sm font-extrabold text-primary">
              Nueva
            </span>
          )
        )}
        {story.activeRunId && <ContinueSlot />}
      </span>
    </>
  );

  if (story.levelState === 'locked') {
    // Bloqueada por nivel de inglés: no es un enlace; la explicación va en la etiqueta y el badge.
    return (
      <div
        role="group"
        aria-disabled="true"
        aria-label={storyCardLabel(story)}
        className={`${shape} border-dashed opacity-80`}
      >
        {content}
      </div>
    );
  }
  return (
    <Link
      to={`/stories/${story.slug}`}
      aria-label={storyCardLabel(story)}
      className={`${shape} shadow-[0_4px_0_0_var(--border)] transition hover:-translate-y-0.5 hover:border-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary active:translate-y-0.5 active:shadow-none motion-reduce:transition-none motion-reduce:hover:translate-y-0`}
    >
      {content}
    </Link>
  );
}

/** Un punto por final: relleno si ya se descubrió. Decorativo: el texto "Finales n/m" lo dice. */
function EndingDots({ found, total }: { found: number; total: number }) {
  return (
    <span aria-hidden="true" className="flex gap-1">
      {Array.from({ length: total }, (_, index) => (
        <span
          key={index}
          className={`size-2.5 rounded-full ${index < found ? 'bg-brand-warm' : 'bg-border'}`}
        />
      ))}
    </span>
  );
}

function ListSkeleton() {
  return (
    <div aria-busy="true" className={STORY_GRID}>
      <span className="sr-only">Cargando las historias…</span>
      {Array.from({ length: 6 }, (_, index) => (
        <Card key={index} className="flex flex-col gap-3">
          <div className="flex gap-3">
            <Skeleton className="size-14 shrink-0 rounded-2xl" />
            <div className="flex flex-1 flex-col gap-2">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-6 w-3/4" />
            </div>
          </div>
          <Skeleton className="h-4 w-full" />
        </Card>
      ))}
    </div>
  );
}
