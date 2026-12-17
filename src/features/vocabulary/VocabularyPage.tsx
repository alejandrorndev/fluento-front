import { useEffect, useId, useRef, useState, type ReactNode, type RefObject } from 'react';
import { Button } from '@/shared/ui/Button';
import { Card } from '@/shared/ui/Card';
import { ErrorState } from '@/shared/ui/ErrorState';
import { Skeleton } from '@/shared/ui/Skeleton';
import type { WordDto, WordsQuery } from './api';
import { DeleteMyWordDialog } from './DeleteMyWordDialog';
import { DEFAULT_SCOPE, PAGE_SIZE, useVocabularyFilters } from './filters';
import { MyWordDialog } from './MyWordDialog';
import { Pagination } from './Pagination';
import { useTopics, useWords } from './queries';
import { TopicPicker } from './TopicPicker';
import {
  BoxFilterChips,
  LevelFilter,
  MineFilterChips,
  ScopeFilterChips,
} from './VocabularyFilters';
import { WordCard } from './WordCard';

/**
 * Tarjetas en 1, 2 o 3 columnas según el ancho del contenido. Las de una fila miden lo mismo
 * (estiramiento de la cuadrícula); cada fila mide lo que su tarjeta más alta.
 */
const WORD_GRID = 'grid gap-4 @xl:grid-cols-2 @3xl:grid-cols-3';

function wordCount(total: number): string {
  return total === 1 ? '1 palabra' : `${total} palabras`;
}

export function VocabularyPage() {
  const { filters, setTopic, setScope, setLevel, setBox, setMine, setPage, clearFilters } =
    useVocabularyFilters();
  const topics = useTopics();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const myWords = useMyWordActions(headingRef);

  // El filtro de la URL es el slug; la API pide el id del tema.
  const selectedTopic = filters.topic
    ? topics.data?.find((topic) => topic.slug === filters.topic)
    : undefined;
  const waitingForTopic = filters.topic !== null && !topics.isSuccess;
  const unknownTopic = filters.topic !== null && topics.isSuccess && !selectedTopic;

  const query: WordsQuery = {
    topicId: selectedTopic?.id,
    scope: filters.scope,
    cefrLevel: filters.level ?? undefined,
    box: filters.box ?? undefined,
    page: filters.page,
    pageSize: PAGE_SIZE,
  };
  const words = useWords(query, {
    enabled: !waitingForTopic && !unknownTopic,
    mine: filters.mine,
  });

  // Sin la lista de temas no se puede traducir el slug: ese error manda.
  const error = (filters.topic !== null ? topics.error : null) ?? words.error;
  const isRetrying =
    error !== null && (error === topics.error ? topics.isFetching : words.isFetching);
  const retry = () => void (error === topics.error ? topics.refetch() : words.refetch());

  const total = unknownTopic ? 0 : words.data?.total;
  const activeFilters = [
    filters.topic,
    filters.scope !== DEFAULT_SCOPE,
    filters.level,
    filters.box,
    filters.mine,
  ].filter(Boolean).length;
  const filtered = activeFilters > 0;
  // Solo "Mis palabras" y sin ninguna: se invita a agregar la primera.
  const noWordsOfMine = filters.mine && !filters.level && !filters.box && total === 0;

  // Consultas de contenedor: las columnas dependen del ancho que deja el menú, no de la pantalla.
  return (
    <section className="@container flex flex-col gap-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h1
            ref={headingRef}
            tabIndex={-1}
            className="text-3xl font-extrabold text-primary outline-none"
          >
            Mi vocabulario
          </h1>
          <p aria-live="polite" className="min-h-6 font-semibold text-muted">
            {total !== undefined && !error ? (
              <>
                <span className="font-extrabold text-foreground">{wordCount(total)}</span>
                {filtered ? ' con estos filtros' : ' para aprender'}
              </>
            ) : null}
          </p>
        </div>
        <Button onClick={myWords.openCreate} className="w-full sm:w-auto">
          <span aria-hidden="true">＋</span> Agregar palabra
        </Button>
        {/* Región siempre presente para que el lector de pantalla anuncie cada aviso. */}
        <div role="status" className="w-full">
          {myWords.notice && (
            <p
              key={myWords.notice}
              className="rounded-2xl border-2 border-success/50 bg-success/10 px-4 py-3 font-bold motion-safe:animate-pop"
            >
              <span aria-hidden="true">✅ </span>
              {myWords.notice}
            </p>
          )}
        </div>
      </header>

      <FiltersPanel activeCount={activeFilters}>
        <TopicPicker
          label="Tema"
          topics={topics.data}
          selected={filters.topic}
          onSelect={setTopic}
          hideMyWords
        />
        <div className="flex flex-wrap gap-x-8 gap-y-4 border-t-2 border-border pt-4">
          <MineFilterChips mine={filters.mine} onChange={setMine} />
          <ScopeFilterChips selected={filters.scope} onSelect={setScope} />
          <LevelFilter selected={filters.level} onSelect={setLevel} />
          <BoxFilterChips selected={filters.box} onSelect={setBox} />
        </div>
      </FiltersPanel>

      {error && !isRetrying ? (
        <ErrorState message={error.message} onRetry={retry} />
      ) : unknownTopic ? (
        <EmptyState onClear={clearFilters} />
      ) : !words.data || isRetrying ? (
        <WordListSkeleton />
      ) : words.data.items.length === 0 ? (
        noWordsOfMine ? (
          <NoWordsOfMineState onAdd={myWords.openCreate} />
        ) : words.data.total === 0 ? (
          <EmptyState onClear={clearFilters} />
        ) : (
          <OutOfRangeState onFirstPage={() => setPage(1)} />
        )
      ) : (
        <div className="flex flex-col gap-6">
          <ul
            aria-label="Palabras"
            aria-busy={words.isPlaceholderData}
            className={`${WORD_GRID} transition-opacity ${
              words.isPlaceholderData ? 'opacity-60' : ''
            }`}
          >
            {words.data.items.map((word) => (
              <li key={word.id} className="flex">
                <WordCard word={word} onEdit={myWords.openEdit} onDelete={myWords.openDelete} />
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

      <MyWordDialog
        open={myWords.form.open}
        word={myWords.form.word}
        onClose={myWords.closeForm}
        onSaved={myWords.saved}
      />
      <DeleteMyWordDialog
        word={myWords.deleting}
        onClose={myWords.closeDelete}
        onDeleted={myWords.deleted}
      />
    </section>
  );
}

/**
 * Panel de filtros, arriba de las tarjetas: el tema en su fila; origen, nivel y estado en las
 * siguientes. En celular (< 640 px) ocupa más de una pantalla, así que se pliega tras el botón
 * "Filtros" (con cuántos hay activos); desde `sm` siempre está abierto y el botón no se ve.
 */
function FiltersPanel({ activeCount, children }: { activeCount: number; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  return (
    <div className="flex flex-col gap-3">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((current) => !current)}
        className="inline-flex min-h-11 items-center justify-between gap-2 rounded-2xl border-2 border-border bg-surface px-4 py-2 font-bold text-foreground transition hover:border-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:hidden"
      >
        <span className="inline-flex items-center gap-2">
          Filtros
          {activeCount > 0 && (
            <span className="rounded-full bg-primary px-2 text-xs font-extrabold text-on-primary">
              {activeCount}
              <span className="sr-only">{activeCount === 1 ? ' activo' : ' activos'}</span>
            </span>
          )}
        </span>
        <span aria-hidden="true" className={`transition ${open ? 'rotate-180' : ''}`}>
          ▾
        </span>
      </button>
      <Card
        id={panelId}
        data-open={open}
        className={`${open ? 'flex' : 'hidden'} flex-col gap-4 sm:flex`}
      >
        {children}
      </Card>
    </div>
  );
}

/** Estado de los diálogos de palabras propias y el aviso tras guardar o borrar. */
function useMyWordActions(headingRef: RefObject<HTMLHeadingElement | null>) {
  const [form, setForm] = useState<{ open: boolean; word: WordDto | null }>({
    open: false,
    word: null,
  });
  const [deleting, setDeleting] = useState<WordDto | null>(null);
  const [notice, setNotice] = useState('');
  const [deletions, setDeletions] = useState(0);

  // Tras borrar, el botón que abrió el diálogo ya no existe: el foco va al título de la página.
  useEffect(() => {
    if (deletions > 0) headingRef.current?.focus();
  }, [deletions, headingRef]);

  return {
    form,
    deleting,
    notice,
    openCreate: () => setForm({ open: true, word: null }),
    openEdit: (word: WordDto) => setForm({ open: true, word }),
    closeForm: () => setForm((current) => ({ ...current, open: false })),
    saved: (word: WordDto, created: boolean) => {
      setForm((current) => ({ ...current, open: false }));
      setNotice(
        created ? `¡Listo! Agregaste «${word.term}» a tus palabras.` : `Guardaste «${word.term}».`,
      );
    },
    openDelete: (word: WordDto) => setDeleting(word),
    closeDelete: () => setDeleting(null),
    deleted: (word: WordDto) => {
      setDeleting(null);
      setNotice(`Borraste «${word.term}».`);
      setDeletions((count) => count + 1);
    },
  };
}

function WordListSkeleton() {
  return (
    <div aria-busy="true" className={WORD_GRID}>
      <span className="sr-only">Cargando palabras…</span>
      {Array.from({ length: 6 }, (_, index) => (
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
      <p className="text-muted">Prueba con otro tema, alcance, nivel, estado u origen.</p>
      <Button onClick={onClear}>Limpiar filtros</Button>
    </Card>
  );
}

function NoWordsOfMineState({ onAdd }: { onAdd: () => void }) {
  return (
    <Card className="flex flex-col items-center gap-4 text-center">
      <span aria-hidden="true" className="text-5xl">
        ✍️
      </span>
      <p className="text-lg font-bold">Aún no tienes palabras propias</p>
      <p className="text-muted">
        Agrega las palabras que te encuentras en el trabajo o en tu día a día y estúdialas como las
        demás.
      </p>
      <Button onClick={onAdd}>
        <span aria-hidden="true">＋</span> Agregar palabra
      </Button>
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
