import { useId } from 'react';
import { ButtonLink } from '@/shared/ui/ButtonLink';
import { StudyErrorCode } from './api';
import { useStartSession } from './queries';
import { StudyLauncher } from './StudyLauncher';

/** Aclaración de la sesión extra: ya no da bono diario, pero sí puntos. */
export function ExtraSessionNote() {
  return (
    <p className="text-sm font-semibold text-muted">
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
};

/**
 * Estado "al día": invita a una sesión extra con el selector de tema. Si no quedan palabras
 * nunca vistas (lo dice el panel o el back con `NOTHING_TO_STUDY` sin tema), lo celebra.
 */
export function LearnMore({ unseenWords }: LearnMoreProps) {
  const start = useStartSession();
  const headingId = useId();
  const nothingLeft =
    start.error?.code === StudyErrorCode.NothingToStudy && start.variables?.topicId === undefined;

  if (unseenWords === 0 || nothingLeft) return <AllWordsLearned />;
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
