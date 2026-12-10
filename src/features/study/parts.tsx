import type { CefrLevel, PartOfSpeech } from '@/features/vocabulary/api';
import { highlightTerm } from '@/features/vocabulary/highlight';
import { partOfSpeechLabels } from '@/features/vocabulary/labels';
import type { ApiError } from '@/shared/api/api-error';
import { Button } from '@/shared/ui/Button';

const levelBadgeClasses: Record<CefrLevel, string> = {
  A1: 'bg-success',
  A2: 'bg-success',
  B1: 'bg-primary',
  B2: 'bg-streak',
  C1: 'bg-error',
  C2: 'bg-error',
};

/** Tipo de palabra y nivel, con los mismos colores que "Mi vocabulario". */
export function WordTags({
  partOfSpeech,
  cefrLevel,
}: {
  partOfSpeech: PartOfSpeech;
  cefrLevel: CefrLevel;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="rounded-full border-2 border-border bg-background px-2.5 py-0.5 text-xs font-bold text-foreground">
        {partOfSpeechLabels[partOfSpeech]}
      </span>
      <span
        className={`rounded-xl px-2.5 py-0.5 text-xs font-extrabold text-on-primary shadow-[0_2px_0_0_rgb(0_0_0/0.2)] ${levelBadgeClasses[cefrLevel]}`}
      >
        <span className="sr-only">Nivel </span>
        {cefrLevel}
      </span>
    </div>
  );
}

/** Frase en inglés con el término resaltado. */
export function HighlightedSentence({
  sentence,
  term,
  className = '',
}: {
  sentence: string;
  term?: string;
  className?: string;
}) {
  const segments = term ? highlightTerm(sentence, term) : [{ text: sentence, highlighted: false }];
  return (
    <p
      lang="en"
      className={`rounded-2xl border-l-4 border-primary/50 bg-background px-4 py-3 text-lg ${className}`}
    >
      {segments.map((segment, index) =>
        segment.highlighted ? (
          <mark key={index} className="rounded-md bg-streak/25 px-1 font-bold text-foreground">
            {segment.text}
          </mark>
        ) : (
          <span key={index}>{segment.text}</span>
        ),
      )}
    </p>
  );
}

/** Etiqueta de los reintentos al final de la sesión. */
export function RetryBadge() {
  return (
    <p className="flex flex-wrap items-center gap-2 text-sm font-semibold text-muted">
      <span className="rounded-full bg-streak px-3 py-0.5 text-xs font-extrabold tracking-wide text-on-primary uppercase">
        Repaso
      </span>
      Este repaso no suma puntos.
    </p>
  );
}

/** Aviso cuando falla el envío: lo elegido o escrito sigue en pantalla y se puede reintentar. */
export function AnswerErrorAlert({ error, onRetry }: { error: ApiError; onRetry: () => void }) {
  return (
    <div
      role="alert"
      className="flex flex-col gap-3 rounded-2xl border-2 border-error/50 bg-error/10 p-4 sm:flex-row sm:items-center sm:justify-between"
    >
      <p className="font-semibold text-error">{error.message}</p>
      <Button onClick={onRetry} className="shrink-0">
        Reintentar
      </Button>
    </div>
  );
}
