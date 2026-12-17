import { useId } from 'react';
import { ButtonLink } from '@/shared/ui/ButtonLink';
import { nothingToStudyReason } from './api';
import { ExtraLimitNotice, LevelExhaustedNotice } from './NothingToStudyNotices';
import { useStartSession } from './queries';
import { StudyLauncher } from './StudyLauncher';

/** Aclaración de la sesión extra: ya no da bono diario, pero sí puntos. */
export function ExtraSessionNote({ className = '' }: { className?: string }) {
  return (
    <p className={`text-sm font-semibold text-muted ${className}`}>
      Ya cumpliste tu meta de hoy. Estas palabras son extra: no dan bono, pero suman puntos.
    </p>
  );
}

type AllWordsLearnedProps = {
  /** Enlace a "Mi vocabulario"; se omite donde la tarjeta de alrededor ya lo tiene. */
  showVocabularyLink?: boolean;
};

/** Ya no quedan palabras nunca vistas: no hay sesión extra posible. */
export function AllWordsLearned({ showVocabularyLink = false }: AllWordsLearnedProps) {
  return (
    <div
      role="status"
      className="flex w-full flex-col items-center gap-3 rounded-3xl border-2 border-success/50 bg-success/10 p-4 text-center motion-safe:animate-pop"
    >
      <p className="text-xl font-extrabold">
        <span aria-hidden="true">🏆 </span>¡Aprendiste todas las palabras!
      </p>
      <p className="font-semibold text-muted">
        Ya viste todo el vocabulario. Sigue con tus repasos para no olvidarlo.
      </p>
      {showVocabularyLink && (
        <ButtonLink to="/vocabulary" variant="secondary">
          Mi vocabulario
        </ButtonLink>
      )}
    </div>
  );
}

type LearnMoreProps = {
  /** Del panel; sin dato (cargando o con error) se ofrece igual y decide el back. */
  unseenWords?: number;
  /** Nivel de inglés actual: si se agotó, se ofrece la sesión reto del siguiente. */
  currentLevel?: string;
  /** Selector de tema plegado tras "Elegir tema" (el Inicio). */
  compact?: boolean;
};

/**
 * Estado "al día": invita a una sesión extra con el selector de tema. Si el back la rechaza sin
 * tema (`NOTHING_TO_STUDY`), lo dice según el motivo: extra de hoy ya hecha, nivel agotado o, si
 * no quedan palabras nunca vistas (también lo puede decir el panel), lo celebra.
 */
export function LearnMore({ unseenWords, currentLevel, compact = false }: LearnMoreProps) {
  const start = useStartSession();
  const headingId = useId();
  const reason = start.variables?.topicId === undefined ? nothingToStudyReason(start.error) : null;

  if (reason === 'extra-limit') return <ExtraLimitNotice />;
  if (reason === 'level-exhausted') return <LevelExhaustedNotice currentLevel={currentLevel} />;
  if (unseenWords === 0 || reason !== null) return <AllWordsLearned />;
  return (
    <section
      aria-labelledby={headingId}
      className={`flex w-full flex-col gap-3 rounded-3xl border-2 border-primary/30 bg-primary/10 p-4 text-left ${compact ? 'short:p-3' : ''}`}
    >
      <h3 id={headingId} className={`text-lg font-extrabold ${compact ? 'short:sr-only' : ''}`}>
        <span aria-hidden="true">🚀 </span>¿Quieres seguir? Aprende 10 palabras más
      </h3>
      {/* En el Inicio con poco alto (celular en horizontal) la nota se omite: el botón va primero. */}
      <ExtraSessionNote className={compact ? 'short:hidden' : ''} />
      <StudyLauncher
        start={start}
        startLabel="Aprender 10 palabras más"
        mode="extra"
        compact={compact}
      />
    </section>
  );
}
