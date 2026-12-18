import { useId, useState, type ReactNode } from 'react';
import { TopicPicker } from '@/features/vocabulary/TopicPicker';
import { useTopics } from '@/features/vocabulary/queries';
import { Button } from '@/shared/ui/Button';
import { StudyErrorCode, type StudySessionMode } from './api';
import { AnswerErrorAlert } from './parts';
import type { useStartSession } from './queries';

type StudyLauncherProps = {
  /** Mutación de inicio del padre: decide qué hacer con `NOTHING_TO_STUDY` sin tema. */
  start: ReturnType<typeof useStartSession>;
  startLabel: string;
  /** `extra`: seguir aprendiendo tras la meta del día. Por defecto, la sesión del día. */
  mode?: StudySessionMode;
  /**
   * Compacto (el Inicio): primero el botón, a lo ancho, y el selector de tema plegado tras
   * "Elegir tema". Por defecto, el selector a la vista y el botón debajo.
   */
  compact?: boolean;
  /** Texto junto al botón en el modo compacto (p. ej. lo que espera). */
  hint?: ReactNode;
  /** Otra acción en la misma fila que el botón, en el modo compacto (p. ej. la sesión reto). */
  secondaryAction?: ReactNode;
};

/**
 * Selector de tema y botón para empezar. El tema solo elige las palabras nuevas (spec 4.1):
 * los repasos son siempre de todos los temas.
 */
export function StudyLauncher({
  start,
  startLabel,
  mode = 'daily',
  compact = false,
  hint,
  secondaryAction,
}: StudyLauncherProps) {
  const topics = useTopics();
  const [selected, setSelected] = useState<string | null>(null);
  const [topicsOpen, setTopicsOpen] = useState(!compact);
  const pickerId = useId();
  const selectedTopic = selected
    ? topics.data?.find((topic) => topic.slug === selected)
    : undefined;

  const launch = () => start.mutate({ topicId: selectedTopic?.id, mode });
  const failedTopicId = start.variables?.topicId;
  const nothingInTopic =
    start.error?.code === StudyErrorCode.NothingToStudy && failedTopicId !== undefined;
  const failedTopicName = topics.data?.find((topic) => topic.id === failedTopicId)?.name;
  const otherError =
    start.error && start.error.code !== StudyErrorCode.NothingToStudy ? start.error : null;

  const select = (slug: string | null) => {
    setSelected(slug);
    if (nothingInTopic) start.reset();
  };

  const picker = (
    <div id={pickerId} className="flex flex-col gap-4">
      {topics.error ? (
        <p className="flex flex-wrap items-center gap-x-3 gap-y-2 text-sm font-semibold text-muted">
          No pudimos cargar los temas; puedes estudiar de todos.
          <Button
            variant="secondary"
            className="min-h-9 px-3 text-sm"
            onClick={() => void topics.refetch()}
          >
            Cargar temas
          </Button>
        </p>
      ) : (
        <TopicPicker
          label="Elige un tema"
          topics={topics.data}
          selected={selected}
          onSelect={select}
        />
      )}
      <p className="text-sm text-muted">
        El tema elige tus palabras nuevas; los repasos son siempre de todos los temas.
      </p>
    </div>
  );

  const notices = (
    <>
      {nothingInTopic && (
        <p
          role="status"
          className="rounded-2xl border-2 border-streak/40 bg-streak/10 px-4 py-3 font-semibold"
        >
          <span aria-hidden="true">🌙 </span>
          {failedTopicName ? `En «${failedTopicName}»` : 'En ese tema'}{' '}
          {mode === 'extra'
            ? 'ya aprendiste todas las palabras.'
            : 'no te quedan palabras nuevas por hoy y no tienes repasos pendientes.'}{' '}
          Prueba con otro tema.
        </p>
      )}
      {otherError && (
        <AnswerErrorAlert error={otherError} onRetry={() => start.mutate(start.variables ?? {})} />
      )}
    </>
  );

  if (compact) {
    return (
      <div className="flex w-full flex-col gap-3 text-left">
        {notices}
        {secondaryAction ? (
          // Dos acciones del mismo peso: en fila si caben; en el celular, una debajo de otra.
          <div className="flex flex-col gap-2 @sm:flex-row @sm:items-start">
            <Button
              onClick={launch}
              disabled={start.isPending}
              className="min-h-12 w-full font-extrabold @sm:flex-1"
            >
              {start.isPending ? 'Preparando…' : startLabel}
            </Button>
            <div className="@sm:flex-1">{secondaryAction}</div>
          </div>
        ) : (
          <div className="flex flex-col gap-1.5">
            <Button
              onClick={launch}
              disabled={start.isPending}
              className="min-h-14 w-full text-lg font-extrabold"
            >
              {start.isPending ? 'Preparando…' : startLabel}
            </Button>
            {hint && <p className="text-center text-sm font-semibold text-muted">{hint}</p>}
          </div>
        )}
        <button
          type="button"
          aria-expanded={topicsOpen}
          aria-controls={pickerId}
          onClick={() => setTopicsOpen((open) => !open)}
          className="inline-flex min-h-11 items-center gap-1 self-start rounded-xl px-2 text-sm font-bold text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          {selectedTopic ? `Tema: ${selectedTopic.name}` : 'Elegir tema'}
          <span aria-hidden="true">{topicsOpen ? '▴' : '▾'}</span>
        </button>
        {topicsOpen && picker}
      </div>
    );
  }

  return (
    <div className="flex w-full flex-col gap-4 text-left">
      {picker}
      {notices}
      <Button
        onClick={launch}
        disabled={start.isPending}
        className="w-full text-lg sm:w-auto sm:self-center"
      >
        {start.isPending ? 'Preparando…' : startLabel}
      </Button>
    </div>
  );
}
