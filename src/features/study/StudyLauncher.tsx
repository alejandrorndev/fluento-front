import { useState } from 'react';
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
};

/**
 * Selector de tema y botón para empezar. El tema solo elige las palabras nuevas (spec 4.1):
 * los repasos son siempre de todos los temas.
 */
export function StudyLauncher({ start, startLabel, mode = 'daily' }: StudyLauncherProps) {
  const topics = useTopics();
  const [selected, setSelected] = useState<string | null>(null);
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

  return (
    <div className="flex w-full flex-col gap-4 text-left">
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
