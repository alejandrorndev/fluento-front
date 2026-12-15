import { useId } from 'react';
import { Chip, ChipGroupLabel, ChipRow } from '@/shared/ui/Chip';
import { Skeleton } from '@/shared/ui/Skeleton';
import { MY_WORDS_TOPIC_SLUG, type TopicCategory, type TopicDto } from './api';

const categoryLabels: Record<TopicCategory, string> = {
  general: 'General',
  work: 'Trabajo',
};

const CATEGORY_ORDER: TopicCategory[] = ['general', 'work'];

/** "3/22" a la vista; "3 de 22 empezadas" para los lectores de pantalla. */
function Progress({ started, total }: { started: number; total: number }) {
  return (
    <>
      <span aria-hidden="true">
        {started}/{total}
      </span>
      <span className="sr-only">
        {started} de {total} empezadas
      </span>
    </>
  );
}

type TopicPickerProps = {
  /** `undefined` mientras cargan. */
  topics: TopicDto[] | undefined;
  /** Slug del tema elegido, o `null` para "Todos". */
  selected: string | null;
  onSelect: (slug: string | null) => void;
  /** Nombre del grupo de chips. */
  label: string;
  /** Oculta el chip del tema "Mis palabras" (donde hay otro filtro para ellas). Cuenta igual en "Todos". */
  hideMyWords?: boolean;
};

/**
 * Chips "Todos" (y "Mis palabras", si el usuario tiene) más los temas agrupados por categoría,
 * cada uno con `startedWords/totalWords`. Se usa para filtrar "Mi vocabulario" y para elegir el
 * tema antes de estudiar.
 */
export function TopicPicker({
  topics,
  selected,
  onSelect,
  label,
  hideMyWords = false,
}: TopicPickerProps) {
  const id = useId();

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
  const started = topics.reduce((sum, topic) => sum + topic.startedWords, 0);
  const labelId = `${id}-label`;
  // El tema de las palabras propias va junto a "Todos", fuera de las categorías.
  const myWords = topics.find((topic) => topic.slug === MY_WORDS_TOPIC_SLUG);
  const catalog = topics.filter((topic) => topic !== myWords);

  return (
    <div role="group" aria-labelledby={labelId} className="flex flex-col gap-2">
      <ChipGroupLabel id={labelId}>{label}</ChipGroupLabel>
      <ChipRow>
        <Chip
          active={selected === null}
          onClick={() => onSelect(null)}
          count={<Progress started={started} total={total} />}
        >
          Todos
        </Chip>
        {myWords && !hideMyWords && (
          <Chip
            active={selected === myWords.slug}
            onClick={() => onSelect(myWords.slug)}
            count={<Progress started={myWords.startedWords} total={myWords.totalWords} />}
          >
            <span aria-hidden="true">✍️</span> {myWords.name}
          </Chip>
        )}
      </ChipRow>
      {CATEGORY_ORDER.map((category) => {
        const inCategory = catalog.filter((topic) => topic.category === category);
        if (inCategory.length === 0) return null;
        const categoryId = `${id}-${category}`;
        return (
          <div
            key={category}
            role="group"
            aria-labelledby={categoryId}
            className="flex flex-col gap-1"
          >
            <ChipGroupLabel id={categoryId}>{categoryLabels[category]}</ChipGroupLabel>
            <ChipRow>
              {inCategory.map((topic) => (
                <Chip
                  key={topic.id}
                  active={selected === topic.slug}
                  onClick={() => onSelect(topic.slug)}
                  count={<Progress started={topic.startedWords} total={topic.totalWords} />}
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
