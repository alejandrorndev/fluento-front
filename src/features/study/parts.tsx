import type { CefrLevel, PartOfSpeech } from '@/features/vocabulary/api';
import { highlightTerm } from '@/features/vocabulary/highlight';
import { levelColorClasses, partOfSpeechLabels } from '@/features/vocabulary/labels';
import type { ReactNode } from 'react';
import type { ApiError } from '@/shared/api/api-error';
import { Button } from '@/shared/ui/Button';
import { Card } from '@/shared/ui/Card';
import { SpeakButton } from '@/shared/speech/SpeakButton';
import { useAutoplaySlow } from '@/shared/speech/useAutoplaySlow';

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
        className={`rounded-xl px-2.5 py-0.5 text-xs font-extrabold text-on-primary shadow-[0_2px_0_0_rgb(0_0_0/0.2)] ${levelColorClasses[cefrLevel].badge}`}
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

/** Frase de ejemplo resaltada con su 🔊 al lado. */
export function SpokenSentence({ sentence, term }: { sentence: string; term?: string }) {
  return (
    <div className="flex items-start gap-2">
      <HighlightedSentence sentence={sentence} term={term} className="min-w-0 flex-1" />
      <SpeakButton text={sentence} size="sm" className="mt-2" />
    </div>
  );
}

/** Término grande con su 🔊 al lado; se dice solo y lento al aparecer. */
export function SpokenTerm({ term, className }: { term: string; className: string }) {
  useAutoplaySlow(term);
  return (
    <div className="flex items-center gap-3">
      <h2 lang="en" className={`min-w-0 font-extrabold break-words text-foreground ${className}`}>
        {term}
      </h2>
      <SpeakButton text={term} />
    </div>
  );
}

/** Etiqueta de los reintentos al final de la sesión. */
export function RetryBadge() {
  return (
    <p className="flex flex-wrap items-center gap-2 text-sm font-semibold text-muted">
      <span className="rounded-full bg-streak-strong px-3 py-0.5 text-xs font-extrabold tracking-wide text-on-primary uppercase">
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

/** Tarjeta de la corrección: borde verde que salta al acertar, rojo que tiembla al fallar. */
export function FeedbackCard({
  isCorrect,
  neutral = false,
  children,
}: {
  isCorrect: boolean;
  /** Ni acierto ni fallo (p. ej. "No lo entendí" en Escuchar): borde neutro y sin sacudida. */
  neutral?: boolean;
  children: ReactNode;
}) {
  const tone = neutral
    ? 'border-border'
    : isCorrect
      ? 'border-success/60 motion-safe:animate-pop'
      : 'border-error/60 motion-safe:animate-shake';
  return (
    <Card role="region" aria-label="Corrección" className={`flex flex-col gap-4 border-4 ${tone}`}>
      {children}
    </Card>
  );
}

type FeedbackStatusProps = {
  isCorrect: boolean;
  /** Insignias junto al veredicto (puntos, bonos). */
  badges?: ReactNode;
  children?: ReactNode;
};

/** Veredicto ("¡Correcto!" / "¡Casi!") con sus insignias y el detalle, anunciado al aparecer. */
export function FeedbackStatus({ isCorrect, badges, children }: FeedbackStatusProps) {
  return (
    <div
      role="status"
      className={`flex flex-col gap-2 rounded-2xl p-4 ${isCorrect ? 'bg-success/15' : 'bg-error/10'}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p
          className={`text-2xl font-extrabold ${isCorrect ? 'text-success-strong' : 'text-error'}`}
        >
          <span aria-hidden="true">{isCorrect ? '🎉 ' : '💪 '}</span>
          {isCorrect ? '¡Correcto!' : '¡Casi!'}
        </p>
        {badges}
      </div>
      {children}
    </div>
  );
}
