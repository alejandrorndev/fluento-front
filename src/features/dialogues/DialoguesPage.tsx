import { useState } from 'react';
import { Link } from 'react-router';
import { levelColorClasses } from '@/features/vocabulary/labels';
import type { CefrLevel } from '@/features/vocabulary/api';
import { Card } from '@/shared/ui/Card';
import { Chip, ChipGroupLabel, ChipRow } from '@/shared/ui/Chip';
import { ErrorState } from '@/shared/ui/ErrorState';
import { unlockLevelFor, unlockText } from '@/shared/level';
import { LevelStateBadge } from '@/shared/ui/LevelStateBadge';
import { Skeleton } from '@/shared/ui/Skeleton';
import type { DialogueCategory, DialogueSummaryDto } from './api';
import { ContinueLink, ContinueSlot } from './ContinueLink';
import { categoryIcons, categoryLabels, dialogueLevelNames } from './labels';
import { useDialogues } from './queries';
import { Stars } from './Stars';

type CategoryFilter = DialogueCategory | 'all';

const filters: { value: CategoryFilter; label: string }[] = [
  { value: 'all', label: 'Todos' },
  { value: 'work', label: categoryLabels.work },
  { value: 'daily', label: categoryLabels.daily },
];

/**
 * `/dialogues`: tarjetas agrupadas por nivel con filtro por categoría. Las tarjetas se reparten
 * según el ancho del contenido: una, dos o tres columnas.
 */
export function DialoguesPage() {
  const dialogues = useDialogues();
  const [category, setCategory] = useState<CategoryFilter>('all');
  const isRetrying = dialogues.error !== null && dialogues.isFetching;

  const all = dialogues.data ?? [];
  const visible = category === 'all' ? all : all.filter((item) => item.category === category);
  const completed = all.filter((item) => item.completions > 0).length;

  let content;
  if (dialogues.isPending || isRetrying) {
    content = <ListSkeleton />;
  } else if (dialogues.error) {
    content = (
      <ErrorState message={dialogues.error.message} onRetry={() => void dialogues.refetch()} />
    );
  } else if (all.length === 0) {
    content = (
      <Card className="flex flex-col items-center gap-2 text-center">
        <span aria-hidden="true" className="text-4xl">
          💬
        </span>
        <p className="text-lg font-bold">Aún no hay diálogos.</p>
        <p className="text-muted">Vuelve pronto: estamos preparando las primeras conversaciones.</p>
      </Card>
    );
  } else {
    content = (
      <>
        <div className="flex flex-col gap-2">
          <ChipGroupLabel id="dialogue-category-label">Categoría</ChipGroupLabel>
          <div role="group" aria-labelledby="dialogue-category-label">
            <ChipRow>
              {filters.map((filter) => (
                <Chip
                  key={filter.value}
                  active={category === filter.value}
                  onClick={() => setCategory(filter.value)}
                  count={
                    filter.value === 'all'
                      ? all.length
                      : all.filter((item) => item.category === filter.value).length
                  }
                >
                  {filter.value !== 'all' && (
                    <span aria-hidden="true">{categoryIcons[filter.value]}</span>
                  )}
                  {filter.label}
                </Chip>
              ))}
            </ChipRow>
          </div>
        </div>
        <DialogueGroups dialogues={visible} />
      </>
    );
  }

  return (
    <section className="@container flex flex-col gap-6">
      <header className="flex flex-col gap-2">
        <h1 className="text-3xl font-extrabold text-primary">Diálogos</h1>
        <p className="text-muted">
          Conversa con personajes en situaciones reales: elige tu respuesta entre 3 opciones y mira
          cómo reaccionan.
        </p>
        {all.length > 0 && (
          <p className="font-bold">
            <span aria-hidden="true">💬 </span>
            {completed} de {all.length} completados
          </p>
        )}
      </header>
      {content}
    </section>
  );
}

function groupByLevel(dialogues: DialogueSummaryDto[]) {
  const groups = new Map<CefrLevel, DialogueSummaryDto[]>();
  for (const dialogue of [...dialogues].sort((a, b) => a.order - b.order)) {
    const group = groups.get(dialogue.cefrLevel) ?? [];
    group.push(dialogue);
    groups.set(dialogue.cefrLevel, group);
  }
  return [...groups.entries()];
}

function DialogueGroups({ dialogues }: { dialogues: DialogueSummaryDto[] }) {
  if (dialogues.length === 0) {
    return <p className="text-muted">No hay diálogos en esta categoría.</p>;
  }
  return (
    <div className="flex flex-col gap-8">
      {groupByLevel(dialogues).map(([level, group]) => (
        <section
          key={level}
          aria-labelledby={`dialogue-level-${level}`}
          className="flex min-w-0 flex-col gap-4"
        >
          <h2
            id={`dialogue-level-${level}`}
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
          <ul className="grid gap-4 @xl:grid-cols-2 @4xl:grid-cols-3 @4xl:gap-5">
            {group.map((dialogue) => (
              <li key={dialogue.slug} className="relative flex min-w-0">
                <DialogueCard dialogue={dialogue} />
                {dialogue.activeRunId && (
                  <ContinueLink
                    to={`/dialogues/${dialogue.slug}?run=${dialogue.activeRunId}`}
                    title={dialogue.title}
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

/**
 * "Pide un café, A1, Vida diaria, recomendado, 2 de 3 estrellas" (o "nuevo" si nunca se completó),
 * con ", partida en curso" si hay una que se puede continuar.
 */
function dialogueCardLabel(dialogue: DialogueSummaryDto) {
  const parts = [dialogue.title, dialogue.cefrLevel, categoryLabels[dialogue.category]];
  if (dialogue.recommended) parts.push('recomendado');
  if (dialogue.levelState === 'challenge') parts.push('reto');
  if (dialogue.levelState === 'locked') {
    parts.push(unlockText(unlockLevelFor(dialogue.cefrLevel), { lowercase: true }));
  }
  parts.push(dialogue.bestStars === null ? 'nuevo' : `${dialogue.bestStars} de 3 estrellas`);
  if (dialogue.activeRunId) parts.push('partida en curso');
  return parts.join(', ');
}

function DialogueCard({ dialogue }: { dialogue: DialogueSummaryDto }) {
  const { character, recommended, bestStars, completions, activeRunId } = dialogue;
  const locked = dialogue.levelState === 'locked';
  const content = (
    <>
      {recommended && (
        <span aria-hidden="true" className="absolute inset-x-0 top-0 h-1.5 bg-brand-warm" />
      )}
      <div className="flex items-start gap-3">
        <span
          aria-hidden="true"
          className="grid size-14 shrink-0 place-items-center rounded-2xl bg-primary/10 text-3xl ring-2 ring-primary/20"
        >
          {character.avatar}
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="rounded-full border-2 border-border bg-background px-2 py-0.5 text-xs font-bold">
              <span aria-hidden="true">{categoryIcons[dialogue.category]} </span>
              {categoryLabels[dialogue.category]}
            </span>
            {recommended && (
              <span className="rounded-full bg-brand-warm-strong px-2 py-0.5 text-xs font-extrabold text-white">
                Recomendado
              </span>
            )}
            <LevelStateBadge state={dialogue.levelState} level={dialogue.cefrLevel} />
          </div>
          <span className="text-lg leading-snug font-extrabold break-words">{dialogue.title}</span>
          <span className="text-sm font-semibold text-muted">
            {character.name} · {character.roleEs}
          </span>
        </div>
      </div>
      <span className="text-sm text-muted">{dialogue.summaryEs}</span>
      <span className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t-2 border-border pt-3">
        {bestStars !== null ? (
          <Stars count={bestStars} label={`Mejor resultado: ${bestStars} de 3 estrellas`} />
        ) : (
          <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-sm font-extrabold text-primary">
            Nuevo
          </span>
        )}
        {completions > 0 && (
          <span className="text-sm font-bold text-muted">
            {completions === 1 ? 'Completado 1 vez' : `Completado ${completions} veces`}
          </span>
        )}
        {activeRunId && <ContinueSlot />}
      </span>
    </>
  );
  const shape = `relative flex min-w-0 flex-1 flex-col gap-3 overflow-hidden rounded-3xl border-2 bg-surface p-4 pt-5 sm:p-5 sm:pt-6 ${
    recommended ? 'border-primary/60' : 'border-border'
  }`;

  if (locked) {
    // Bloqueado por nivel de inglés: no es un enlace; la explicación va en la etiqueta y el badge.
    return (
      <div
        role="group"
        aria-disabled="true"
        aria-label={dialogueCardLabel(dialogue)}
        className={`${shape} border-dashed opacity-80`}
      >
        {content}
      </div>
    );
  }
  return (
    <Link
      to={`/dialogues/${dialogue.slug}`}
      aria-label={dialogueCardLabel(dialogue)}
      className={`${shape} shadow-[0_4px_0_0_var(--border)] transition hover:-translate-y-0.5 hover:border-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary active:translate-y-0.5 active:shadow-none motion-reduce:transition-none motion-reduce:hover:translate-y-0`}
    >
      {content}
    </Link>
  );
}

function ListSkeleton() {
  return (
    <div aria-busy="true" className="grid gap-4 @xl:grid-cols-2 @4xl:grid-cols-3 @4xl:gap-5">
      <span className="sr-only">Cargando los diálogos…</span>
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
