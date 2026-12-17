import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Button } from '@/shared/ui/Button';
import { Card } from '@/shared/ui/Card';
import type { PlacementItemDto } from './api';
import { SKILL_LABELS } from './descriptors';
import { ListenButton } from './ListenButton';
import type { PlacementProgress } from './placement-state';

type PlacementQuestionProps = {
  item: PlacementItemDto;
  progress: PlacementProgress;
  /** `null` = "No lo sé". */
  onAnswer: (optionId: string | null) => void;
  pending: boolean;
};

/**
 * Una pregunta por pantalla: enunciado en inglés, texto (lectura) o audio (escucha) y las opciones
 * como grupo de radio. No dice si se acertó. El padre la monta de nuevo en cada ítem, y el foco va
 * al enunciado.
 */
export function PlacementQuestion({ item, progress, onAnswer, pending }: PlacementQuestionProps) {
  const [selected, setSelected] = useState<string | null>(null);
  const legendRef = useRef<HTMLLegendElement>(null);

  useEffect(() => {
    legendRef.current?.focus();
  }, [item.id]);

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (selected && !pending) onAnswer(selected);
  };

  return (
    <Card className="flex flex-col gap-5">
      <div className="flex flex-col gap-2">
        <p className="flex flex-wrap justify-between gap-2 text-sm font-bold text-muted">
          <span>{progress.label}</span>
          <span>{SKILL_LABELS[item.skill]}</span>
        </p>
        <div
          role="progressbar"
          aria-label="Progreso de la etapa"
          aria-valuemin={0}
          aria-valuemax={progress.total}
          aria-valuenow={progress.number - 1}
          aria-valuetext={progress.label}
          className="h-3 overflow-hidden rounded-full bg-border"
        >
          <div
            className="h-full rounded-full bg-primary motion-safe:transition-[width] motion-safe:duration-300"
            style={{ width: `${progress.percent}%` }}
          />
        </div>
      </div>

      {item.passage && (
        <blockquote
          lang="en"
          className="rounded-2xl border-l-4 border-primary/50 bg-background px-4 py-3 text-lg leading-relaxed break-words whitespace-pre-line"
        >
          {item.passage}
        </blockquote>
      )}
      {item.audioText && <ListenButton audioText={item.audioText} />}

      <form onSubmit={onSubmit} className="flex flex-col gap-4">
        <fieldset className="flex min-w-0 flex-col gap-3" disabled={pending}>
          <legend
            ref={legendRef}
            tabIndex={-1}
            lang="en"
            className="mb-3 text-xl leading-relaxed font-bold break-words outline-none focus-visible:outline-2 focus-visible:outline-primary sm:text-2xl"
          >
            {item.prompt}
          </legend>
          {item.options.map((option) => {
            const checked = option.optionId === selected;
            return (
              <label
                key={option.optionId}
                className={`flex min-h-14 cursor-pointer items-center gap-3 rounded-2xl border-2 px-4 py-3 text-lg font-bold has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-primary motion-safe:transition ${
                  checked
                    ? 'border-primary bg-primary/15'
                    : 'border-border bg-surface hover:border-primary'
                }`}
              >
                <input
                  type="radio"
                  name={`placement-${item.id}`}
                  value={option.optionId}
                  checked={checked}
                  onChange={() => setSelected(option.optionId)}
                  className="size-5 shrink-0 accent-primary"
                />
                <span lang="en" className="min-w-0 break-words">
                  {option.text}
                </span>
              </label>
            );
          })}
        </fieldset>
        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
          <Button variant="secondary" disabled={pending} onClick={() => onAnswer(null)}>
            No lo sé
          </Button>
          <Button type="submit" disabled={!selected || pending}>
            {pending ? 'Guardando…' : 'Siguiente'}
          </Button>
        </div>
      </form>
    </Card>
  );
}
