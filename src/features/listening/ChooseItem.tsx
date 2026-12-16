import { useEffect, useRef, useState } from 'react';
import { firstLetterOf } from '@/features/study/hints';
import { AnswerErrorAlert } from '@/features/study/parts';
import { TipBox } from '@/features/study/TipBox';
import { useFocusOnMount } from '@/features/study/use-focus-on-mount';
import type { ApiError } from '@/shared/api/api-error';
import { Card } from '@/shared/ui/Card';
import type { ListeningOptionDto } from './api';
import { ListeningAudio } from './ListeningAudio';

type ChooseItemProps = {
  audioText: string;
  options: ListeningOptionDto[];
  submitting: boolean;
  error: ApiError | null;
  onAnswer: (optionId: string) => void;
  /** La sesión ya acumula fallos suficientes: pista con la primera letra de lo que suena. */
  hintUnlocked?: boolean;
};

function isTypingTarget(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))
  );
}

/** "¿Qué oíste?": el audio y cuatro términos en inglés. Se responde con clic o con las teclas 1–4. */
export function ChooseItem({
  audioText,
  options,
  submitting,
  error,
  onAnswer,
  hintUnlocked = false,
}: ChooseItemProps) {
  const [selected, setSelected] = useState<string | null>(null);
  const cardRef = useFocusOnMount<HTMLDivElement>();

  const choose = (optionId: string) => {
    if (submitting) return;
    setSelected(optionId);
    onAnswer(optionId);
  };
  // El listener del teclado siempre llama a la versión más reciente de `choose`.
  const chooseRef = useRef(choose);
  useEffect(() => {
    chooseRef.current = choose;
  });

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.altKey || event.ctrlKey || event.metaKey || isTypingTarget(event.target)) return;
      const index = Number(event.key) - 1;
      const option = Number.isInteger(index) ? options[index] : undefined;
      if (!option) return;
      event.preventDefault();
      chooseRef.current(option.id);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [options]);

  return (
    <Card
      ref={cardRef}
      tabIndex={-1}
      role="region"
      aria-label="Elige lo que oíste"
      className="flex flex-col gap-5 outline-none"
    >
      <p className="text-center text-lg font-bold text-muted">¿Qué oíste?</p>
      <ListeningAudio text={audioText} />
      {hintUnlocked && (
        <TipBox>
          <p>
            Escúchalo lento <span aria-hidden="true">🐢</span>
            {` · empieza por «${firstLetterOf(audioText)}»`}
          </p>
        </TipBox>
      )}

      <div role="group" aria-label="Opciones" className="grid gap-3 sm:grid-cols-2">
        {options.map((option, index) => {
          const isSelected = option.id === selected;
          return (
            <button
              key={option.id}
              type="button"
              lang="en"
              aria-pressed={isSelected}
              aria-keyshortcuts={String(index + 1)}
              disabled={submitting}
              onClick={() => choose(option.id)}
              className={`flex min-h-16 items-center gap-3 rounded-2xl border-2 px-4 py-3 text-left text-lg font-bold shadow-[0_4px_0_0_var(--border)] transition hover:-translate-y-0.5 hover:border-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary active:translate-y-0.5 active:shadow-none disabled:cursor-wait motion-reduce:transition-none motion-reduce:hover:translate-y-0 ${
                isSelected ? 'border-primary bg-primary/15' : 'border-border bg-surface'
              }`}
            >
              <kbd
                aria-hidden="true"
                className="grid size-8 shrink-0 place-items-center rounded-lg border-2 border-border bg-background font-sans text-sm text-muted"
              >
                {index + 1}
              </kbd>
              <span className="min-w-0 break-words">{option.text}</span>
            </button>
          );
        })}
      </div>
      <p className="hidden text-sm text-muted sm:block">
        Consejo: también puedes responder con las teclas 1 a 4.
      </p>

      {error && selected && !submitting && (
        <AnswerErrorAlert error={error} onRetry={() => choose(selected)} />
      )}
    </Card>
  );
}
