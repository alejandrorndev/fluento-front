import { formatCalendarDate, todayCalendarDate } from '@/shared/lib/dates';
import { Button } from '@/shared/ui/Button';
import type { CefrLevel, PartOfSpeech, WordDto, WordProgressDto } from './api';
import { highlightTerm } from './highlight';
import { MASTERED_BOX, partOfSpeechLabels } from './labels';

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

type WordCardProps = {
  word: WordDto;
  /** Acciones de las palabras propias. */
  onEdit?: (word: WordDto) => void;
  onDelete?: (word: WordDto) => void;
};

export function WordCard({ word, onEdit, onDelete }: WordCardProps) {
  const level = levelClasses[word.cefrLevel];
  const pos = partOfSpeechClasses[word.partOfSpeech];
  const showActions = word.isMine && (onEdit || onDelete);

  return (
    <article
      aria-labelledby={`word-${word.id}`}
      className="relative flex w-full flex-col gap-3 overflow-hidden rounded-3xl border-2 border-border bg-surface p-5 pt-6 shadow-[0_4px_0_0_var(--border)] transition hover:-translate-y-0.5 hover:border-primary motion-reduce:transition-none motion-reduce:hover:translate-y-0"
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
        {word.isMine && (
          <span className="inline-flex items-center gap-1 rounded-full border-2 border-streak bg-streak/15 px-2.5 py-0.5 text-xs font-extrabold text-foreground">
            <span aria-hidden="true">✍️</span>
            Mía
          </span>
        )}
      </div>

      <p className="text-lg font-semibold text-foreground">{word.meaningEs}</p>

      {word.exampleEn ? (
        <Example sentence={word.exampleEn} term={word.term} />
      ) : (
        <p className="flex-1 rounded-2xl border-2 border-dashed border-border px-3 py-2 text-sm text-muted">
          Sin frase de ejemplo
        </p>
      )}

      <div className="mt-auto flex flex-col gap-2">
        <WordProgress progress={word.progress} />
        <p className="text-sm font-semibold text-muted">
          <span aria-hidden="true"># </span>
          <span className="sr-only">Tema: </span>
          {word.topic.name}
        </p>
      </div>

      {showActions && (
        <div className="flex gap-2 border-t-2 border-border pt-3">
          {onEdit && (
            <Button variant="secondary" onClick={() => onEdit(word)} className="flex-1">
              <span aria-hidden="true">✏️</span> Editar
              <span className="sr-only"> {word.term}</span>
            </Button>
          )}
          {onDelete && (
            <Button
              variant="secondary"
              onClick={() => onDelete(word)}
              className="flex-1 hover:border-error hover:text-error"
            >
              <span aria-hidden="true">🗑️</span> Borrar
              <span className="sr-only"> {word.term}</span>
            </Button>
          )}
        </div>
      )}
    </article>
  );
}

/** Frase de ejemplo con el término resaltado. */
function Example({ sentence, term }: { sentence: string; term: string }) {
  return (
    <blockquote
      lang="en"
      className="flex-1 rounded-2xl border-l-4 border-primary/50 bg-background px-3 py-2 text-muted italic"
    >
      {highlightTerm(sentence, term).map((segment, index) =>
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
  );
}

const BOX_COUNT = 5;

/** Estado de la palabra: "Nueva", o su caja con cinco puntos ("Dominada" en la 5) y el próximo repaso. */
function WordProgress({ progress }: { progress: WordProgressDto | null }) {
  if (!progress) {
    return (
      <p className="flex flex-wrap items-center gap-2 text-sm font-bold">
        <span className="inline-flex items-center gap-1 rounded-full border-2 border-primary/40 bg-primary/10 px-2.5 py-0.5 text-foreground">
          <span aria-hidden="true">✨</span>
          Nueva
        </span>
        <span className="font-semibold text-muted">Aún sin estudiar</span>
      </p>
    );
  }

  const mastered = progress.box >= MASTERED_BOX;
  const due = progress.nextReviewOn <= todayCalendarDate();

  return (
    <div className="flex flex-col gap-1.5 rounded-2xl bg-background px-3 py-2">
      <p className="flex flex-wrap items-center gap-2 text-sm font-extrabold">
        <span
          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 ${
            mastered
              ? 'bg-success text-on-primary shadow-[0_2px_0_0_rgb(0_0_0/0.2)]'
              : 'border-2 border-border bg-surface text-foreground'
          }`}
        >
          {mastered && <span aria-hidden="true">🏆</span>}
          {mastered ? 'Dominada' : `Caja ${progress.box}`}
          <span className="sr-only">
            {mastered ? ` (caja ${progress.box} de ${BOX_COUNT})` : ` de ${BOX_COUNT}`}
          </span>
        </span>
        <span aria-hidden="true" className="flex gap-1">
          {Array.from({ length: BOX_COUNT }, (_, index) => (
            <span
              key={index}
              data-testid="box-dot"
              data-filled={index < progress.box}
              className={`size-2.5 rounded-full ${
                index < progress.box ? (mastered ? 'bg-success' : 'bg-primary') : 'bg-border'
              }`}
            />
          ))}
        </span>
      </p>
      <p className={`text-sm font-semibold ${due ? 'font-bold text-foreground' : 'text-muted'}`}>
        {due ? (
          <>
            <span aria-hidden="true">⏰ </span>Toca repasarla hoy
          </>
        ) : (
          <>Próximo repaso: {formatCalendarDate(progress.nextReviewOn)}</>
        )}
      </p>
    </div>
  );
}
