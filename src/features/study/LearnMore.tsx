import { useId } from 'react';
import { ButtonLink } from '@/shared/ui/ButtonLink';
import { nothingToStudyReason } from './api';
import { ChallengeLauncher } from './ChallengeLauncher';
import { nextCefrLevel } from './next-level';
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
  /**
   * En línea (el Inicio al día): sin recuadro ni textos largos; "Aprender más palabras" y "Sesión
   * reto" en una fila y el selector de tema plegado. Por defecto, el recuadro con su nota.
   */
  inline?: boolean;
};

/**
 * Estado "al día": invita a una sesión extra con el selector de tema. Si el back la rechaza sin
 * tema (`NOTHING_TO_STUDY`), lo dice según el motivo: extra de hoy ya hecha, nivel agotado o, si
 * no quedan palabras nunca vistas (también lo puede decir el panel), lo celebra.
 */
export function LearnMore({ unseenWords, currentLevel, inline = false }: LearnMoreProps) {
  const start = useStartSession();
  const headingId = useId();
  const reason = start.variables?.topicId === undefined ? nothingToStudyReason(start.error) : null;

  if (reason === 'extra-limit') return <ExtraLimitNotice />;
  if (reason === 'level-exhausted') return <LevelExhaustedNotice currentLevel={currentLevel} />;
  if (unseenWords === 0 || reason !== null) return <AllWordsLearned />;
  if (inline) {
    return (
      <section aria-labelledby={headingId} className="flex w-full flex-col text-left">
        <h3 id={headingId} className="sr-only">
          ¿Quieres seguir? Aprende 10 palabras más
        </h3>
        <StudyLauncher
          start={start}
          startLabel="Aprender más palabras"
          mode="extra"
          compact
          secondaryAction={
            // Sin nivel siguiente (B2) no hay reto: el botón principal ocupa la fila.
            nextCefrLevel(currentLevel) ? (
              <ChallengeLauncher currentLevel={currentLevel} compact />
            ) : undefined
          }
        />
      </section>
    );
  }
  return (
    <section
      aria-labelledby={headingId}
      className="flex w-full flex-col gap-3 rounded-3xl border-2 border-primary/30 bg-primary/10 p-4 text-left"
    >
      <h3 id={headingId} className="text-lg font-extrabold">
        <span aria-hidden="true">🚀 </span>¿Quieres seguir? Aprende 10 palabras más
      </h3>
      <ExtraSessionNote />
      <StudyLauncher start={start} startLabel="Aprender 10 palabras más" mode="extra" />
    </section>
  );
}
