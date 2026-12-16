import { useState, type FormEvent } from 'react';
import { dictationHintText } from '@/features/study/hints';
import { AnswerErrorAlert } from '@/features/study/parts';
import { TipBox } from '@/features/study/TipBox';
import { useFocusOnMount } from '@/features/study/use-focus-on-mount';
import type { ApiError } from '@/shared/api/api-error';
import { Button } from '@/shared/ui/Button';
import { Card } from '@/shared/ui/Card';
import { ListeningAudio } from './ListeningAudio';

type DictationItemProps = {
  itemId: string;
  audioText: string;
  submitting: boolean;
  error: ApiError | null;
  /** Texto escrito; vacío con "No lo entendí". */
  onAnswer: (text: string) => void;
  /** La sesión ya acumula fallos suficientes: pista con cuántas palabras son y sus iniciales. */
  hintUnlocked?: boolean;
};

/** Dictado: el audio y un campo para escribir lo que se oyó. "Comprobar" también con Enter. */
export function DictationItem({
  itemId,
  audioText,
  submitting,
  error,
  onAnswer,
  hintUnlocked = false,
}: DictationItemProps) {
  const [text, setText] = useState('');
  /** Lo último enviado, para reintentar lo mismo si falla la red. */
  const [sent, setSent] = useState<string | null>(null);
  const inputRef = useFocusOnMount<HTMLInputElement>();
  const inputId = `dictation-${itemId}`;
  const canSubmit = text.trim() !== '' && !submitting;

  const send = (value: string) => {
    if (submitting) return;
    setSent(value);
    onAnswer(value);
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (canSubmit) send(text);
  };

  return (
    <Card role="region" aria-label="Escribe lo que oíste" className="flex flex-col gap-5">
      <p className="text-center text-lg font-bold text-muted">Escribe lo que oíste</p>
      <ListeningAudio text={audioText} />
      {hintUnlocked && (
        <TipBox>
          <p>{dictationHintText(audioText)}</p>
        </TipBox>
      )}

      <form onSubmit={submit} className="flex flex-col gap-3 sm:flex-row">
        <label htmlFor={inputId} className="sr-only">
          Lo que oíste, en inglés
        </label>
        <input
          ref={inputRef}
          id={inputId}
          lang="en"
          value={text}
          onChange={(event) => setText(event.target.value)}
          readOnly={submitting}
          autoComplete="off"
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
          maxLength={200}
          placeholder="Escribe en inglés…"
          className="min-h-12 min-w-0 flex-1 rounded-2xl border-2 border-border bg-background px-4 text-lg font-semibold text-foreground placeholder:text-muted focus:border-primary focus:outline-none"
        />
        <Button type="submit" disabled={!canSubmit} className="text-lg">
          {submitting ? 'Comprobando…' : 'Comprobar'}
        </Button>
      </form>
      <Button
        variant="secondary"
        disabled={submitting}
        onClick={() => send('')}
        className="self-center sm:self-end"
      >
        <span aria-hidden="true">🤷 </span>No lo entendí
      </Button>

      {error && sent !== null && !submitting && (
        <AnswerErrorAlert error={error} onRetry={() => send(sent)} />
      )}
    </Card>
  );
}
