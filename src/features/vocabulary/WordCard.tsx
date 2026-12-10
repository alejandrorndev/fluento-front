import type { CefrLevel, PartOfSpeech, WordDto } from './api';
import { highlightTerm } from './highlight';

const partOfSpeechLabels: Record<PartOfSpeech, string> = {
  noun: 'Sustantivo',
  verb: 'Verbo',
  adjective: 'Adjetivo',
  adverb: 'Adverbio',
  phrase: 'Expresión',
};

/** Borde y punto de color por tipo de palabra; el texto queda en `foreground` para buen contraste. */
const partOfSpeechClasses: Record<PartOfSpeech, { pill: string; dot: string }> = {
  noun: { pill: 'border-primary/50 bg-primary/10', dot: 'bg-primary' },
  verb: { pill: 'border-success/50 bg-success/10', dot: 'bg-success' },
  adjective: { pill: 'border-streak/50 bg-streak/10', dot: 'bg-streak' },
  adverb: { pill: 'border-error/50 bg-error/10', dot: 'bg-error' },
  phrase: { pill: 'border-muted/50 bg-muted/10', dot: 'bg-muted' },
};

/** Color de nivel: verde para lo básico, violeta para el intermedio, naranja para lo avanzado. */
const levelClasses: Record<CefrLevel, { badge: string; stripe: string }> = {
  A1: { badge: 'bg-success', stripe: 'bg-success' },
  A2: { badge: 'bg-success', stripe: 'bg-success' },
  B1: { badge: 'bg-primary', stripe: 'bg-primary' },
  B2: { badge: 'bg-streak', stripe: 'bg-streak' },
  C1: { badge: 'bg-error', stripe: 'bg-error' },
  C2: { badge: 'bg-error', stripe: 'bg-error' },
};

function partOfSpeechLabel(partOfSpeech: PartOfSpeech): string {
  return partOfSpeechLabels[partOfSpeech];
}

type WordCardProps = { word: WordDto };

export function WordCard({ word }: WordCardProps) {
  const level = levelClasses[word.cefrLevel];
  const pos = partOfSpeechClasses[word.partOfSpeech];

  return (
    <article
      aria-labelledby={`word-${word.id}`}
      className="relative flex w-full flex-col gap-3 overflow-hidden rounded-3xl border-2 border-border bg-surface p-5 pt-6 shadow-[0_4px_0_0_var(--border)] transition hover:-translate-y-0.5 hover:border-primary"
    >
      <span aria-hidden="true" className={`absolute inset-x-0 top-0 h-1.5 ${level.stripe}`} />

      <div className="flex items-start justify-between gap-3">
        <h2
          id={`word-${word.id}`}
          lang="en"
          className="min-w-0 text-2xl leading-tight font-extrabold break-words text-foreground"
        >
          {word.term}
        </h2>
        <span
          className={`shrink-0 rounded-xl px-2.5 py-1 text-sm font-extrabold text-on-primary shadow-[0_2px_0_0_rgb(0_0_0/0.2)] ${level.badge}`}
        >
          <span className="sr-only">Nivel </span>
          {word.cefrLevel}
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <span
          className={`inline-flex items-center gap-1.5 rounded-full border-2 px-2.5 py-0.5 text-xs font-bold text-foreground ${pos.pill}`}
        >
          <span aria-hidden="true" className={`size-2 rounded-full ${pos.dot}`} />
          {partOfSpeechLabel(word.partOfSpeech)}
        </span>
      </div>

      <p className="text-lg font-semibold text-foreground">{word.meaningEs}</p>

      <blockquote
        lang="en"
        className="flex-1 rounded-2xl border-l-4 border-primary/50 bg-background px-3 py-2 text-muted italic"
      >
        {highlightTerm(word.exampleEn, word.term).map((segment, index) =>
          segment.highlighted ? (
            <mark
              key={index}
              className="rounded-md bg-streak/25 px-1 font-bold text-foreground not-italic"
            >
              {segment.text}
            </mark>
          ) : (
            <span key={index}>{segment.text}</span>
          ),
        )}
      </blockquote>

      <p className="mt-auto text-sm font-semibold text-muted">
        <span aria-hidden="true"># </span>
        <span className="sr-only">Tema: </span>
        {word.topic.name}
      </p>
    </article>
  );
}
