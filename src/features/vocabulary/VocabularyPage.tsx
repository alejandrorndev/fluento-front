import { Button } from '@/shared/ui/Button';
import { Card } from '@/shared/ui/Card';
import { ErrorState } from '@/shared/ui/ErrorState';
import { Skeleton } from '@/shared/ui/Skeleton';
import type { WordsQuery } from './api';
import { PAGE_SIZE, useVocabularyFilters } from './filters';
import { Pagination } from './Pagination';
import { useTopics, useWords } from './queries';
import { TopicPicker } from './TopicPicker';
import { BoxFilterChips, LevelFilter } from './VocabularyFilters';
import { WordCard } from './WordCard';

function wordCount(total: number): string {
  return total === 1 ? '1 palabra' : `${total} palabras`;
}

export function VocabularyPage() {
  const { filters, setTopic, setLevel, setBox, setPage, clearFilters } = useVocabularyFilters();
  const topics = useTopics();

  // El filtro de la URL es el slug; la API pide el id del tema.
  const selectedTopic = filters.topic
    ? topics.data?.find((topic) => topic.slug === filters.topic)
    : undefined;
  const waitingForTopic = filters.topic !== null && !topics.isSuccess;
  const unknownTopic = filters.topic !== null && topics.isSuccess && !selectedTopic;

  const query: WordsQuery = {
    topicId: selectedTopic?.id,
    cefrLevel: filters.level ?? undefined,
    box: filters.box ?? undefined,
    page: filters.page,
    pageSize: PAGE_SIZE,
  };
  const words = useWords(query, { enabled: !waitingForTopic && !unknownTopic });

  // Sin la lista de temas no se puede traducir el slug: ese error manda.
  const error = (filters.topic !== null ? topics.error : null) ?? words.error;
  const isRetrying =
    error !== null && (error === topics.error ? topics.isFetching : words.isFetching);
  const retry = () => void (error === topics.error ? topics.refetch() : words.refetch());

  const total = unknownTopic ? 0 : words.data?.total;

  return (
    <section className="flex flex-col gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-3xl font-extrabold text-primary">Mi vocabulario</h1>
        <p aria-live="polite" className="min-h-6 font-semibold text-muted">
          {total !== undefined && !error ? (
            <>
              <span className="font-extrabold text-foreground">{wordCount(total)}</span>
              {filters.topic || filters.level || filters.box
                ? ' con estos filtros'
                : ' para aprender'}
            </>
          ) : null}
        </p>
      </header>

      <Card className="flex flex-col gap-4 overflow-hidden">
        <TopicPicker
          label="Tema"
          topics={topics.data}
          selected={filters.topic}
          onSelect={setTopic}
        />
        <LevelFilter selected={filters.level} onSelect={setLevel} />
        <BoxFilterChips selected={filters.box} onSelect={setBox} />
      </Card>

      {error && !isRetrying ? (
        <ErrorState message={error.message} onRetry={retry} />
      ) : unknownTopic ? (
        <EmptyState onClear={clearFilters} />
      ) : !words.data || isRetrying ? (
        <WordListSkeleton />
      ) : words.data.items.length === 0 ? (
        words.data.total === 0 ? (
          <EmptyState onClear={clearFilters} />
        ) : (
          <OutOfRangeState onFirstPage={() => setPage(1)} />
        )
      ) : (
        <div className="flex flex-col gap-6">
          <ul
            aria-label="Palabras"
            aria-busy={words.isPlaceholderData}
            className={`grid auto-rows-fr gap-4 transition-opacity sm:grid-cols-2 ${
              words.isPlaceholderData ? 'opacity-60' : ''
            }`}
          >
            {words.data.items.map((word) => (
              <li key={word.id} className="flex">
                <WordCard word={word} />
              </li>
            ))}
          </ul>
          <Pagination
            page={words.data.page}
            totalPages={Math.max(1, Math.ceil(words.data.total / words.data.pageSize))}
            onChange={setPage}
          />
        </div>
      )}
    </section>
  );
}

function WordListSkeleton() {
  return (
    <div aria-busy="true" className="grid auto-rows-fr gap-4 sm:grid-cols-2">
      <span className="sr-only">Cargando palabras…</span>
      {Array.from({ length: 4 }, (_, index) => (
        <Card key={index} className="flex flex-col gap-3">
          <Skeleton className="h-8 w-2/3" />
          <Skeleton className="h-5 w-24" />
          <Skeleton className="h-6 w-full" />
          <Skeleton className="h-14 w-full" />
        </Card>
      ))}
    </div>
  );
}

function EmptyState({ onClear }: { onClear: () => void }) {
  return (
    <Card className="flex flex-col items-center gap-4 text-center">
      <span aria-hidden="true" className="text-5xl">
        🔍
      </span>
      <p className="text-lg font-bold">No hay palabras con estos filtros</p>
      <p className="text-muted">Prueba con otro tema, nivel o estado.</p>
      <Button onClick={onClear}>Limpiar filtros</Button>
    </Card>
  );
}

function OutOfRangeState({ onFirstPage }: { onFirstPage: () => void }) {
  return (
    <Card className="flex flex-col items-center gap-4 text-center">
      <p className="text-lg font-bold">Esta página no tiene palabras</p>
      <Button onClick={onFirstPage}>Ir a la primera página</Button>
    </Card>
  );
}
