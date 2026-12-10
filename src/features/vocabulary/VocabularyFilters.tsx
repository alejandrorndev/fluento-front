import type { ReactNode } from 'react';
import { Skeleton } from '@/shared/ui/Skeleton';
import type { TopicCategory, TopicDto } from './api';
import { LEVEL_OPTIONS, type LevelOption } from './filters';

const categoryLabels: Record<TopicCategory, string> = {
  general: 'General',
  work: 'Trabajo',
};

const CATEGORY_ORDER: TopicCategory[] = ['general', 'work'];

type ChipProps = {
  active: boolean;
  onClick: () => void;
  children: ReactNode;
  count?: number;
};

function Chip({ active, onClick, children, count }: ChipProps) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`inline-flex min-h-10 shrink-0 items-center gap-2 rounded-full border-2 px-4 py-1.5 text-sm font-bold whitespace-nowrap transition active:translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
        active
          ? 'border-primary bg-primary text-on-primary shadow-[0_3px_0_0_rgb(0_0_0/0.2)]'
          : 'border-border bg-surface text-foreground hover:border-primary'
      }`}
    >
      {children}
      {count !== undefined && (
        <>
          {' '}
          <span
            className={`rounded-full px-2 text-xs font-extrabold ${
              active ? 'bg-on-primary/20' : 'bg-primary/10 text-primary'
            }`}
          >
            {count}
          </span>
        </>
      )}
    </button>
  );
}

/** Fila de chips: se desplaza en horizontal en pantallas pequeñas y se reparte en varias líneas desde `sm`. */
function ChipRow({ children }: { children: ReactNode }) {
  return (
    <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pt-0.5 pb-2 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">
      {children}
    </div>
  );
}

function GroupLabel({ id, children }: { id: string; children: ReactNode }) {
  return (
    <p id={id} className="text-xs font-extrabold tracking-wide text-muted uppercase">
      {children}
    </p>
  );
}

type TopicFilterProps = {
  topics: TopicDto[] | undefined;
  selected: string | null;
  onSelect: (slug: string | null) => void;
};

export function TopicFilter({ topics, selected, onSelect }: TopicFilterProps) {
  if (!topics) {
    return (
      <div className="flex flex-col gap-2" aria-busy="true">
        <span className="sr-only">Cargando temas…</span>
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-10 w-full" />
      </div>
    );
  }

  const total = topics.reduce((sum, topic) => sum + topic.totalWords, 0);

  return (
    <div role="group" aria-labelledby="topic-filter-label" className="flex flex-col gap-2">
      <GroupLabel id="topic-filter-label">Tema</GroupLabel>
      <ChipRow>
        <Chip active={selected === null} onClick={() => onSelect(null)} count={total}>
          Todos
        </Chip>
      </ChipRow>
      {CATEGORY_ORDER.map((category) => {
        const inCategory = topics.filter((topic) => topic.category === category);
        if (inCategory.length === 0) return null;
        const labelId = `topic-category-${category}`;
        return (
          <div
            key={category}
            role="group"
            aria-labelledby={labelId}
            className="flex flex-col gap-1"
          >
            <GroupLabel id={labelId}>{categoryLabels[category]}</GroupLabel>
            <ChipRow>
              {inCategory.map((topic) => (
                <Chip
                  key={topic.id}
                  active={selected === topic.slug}
                  onClick={() => onSelect(topic.slug)}
                  count={topic.totalWords}
                >
                  {topic.name}
                </Chip>
              ))}
            </ChipRow>
          </div>
        );
      })}
    </div>
  );
}

type LevelFilterProps = {
  selected: LevelOption | null;
  onSelect: (level: LevelOption | null) => void;
};

export function LevelFilter({ selected, onSelect }: LevelFilterProps) {
  return (
    <div role="group" aria-labelledby="level-filter-label" className="flex flex-col gap-2">
      <GroupLabel id="level-filter-label">Nivel</GroupLabel>
      <ChipRow>
        <Chip active={selected === null} onClick={() => onSelect(null)}>
          Todos
        </Chip>
        {LEVEL_OPTIONS.map((level) => (
          <Chip key={level} active={selected === level} onClick={() => onSelect(level)}>
            {level}
          </Chip>
        ))}
      </ChipRow>
    </div>
  );
}
