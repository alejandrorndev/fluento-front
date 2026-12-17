import { ButtonLink } from '@/shared/ui/ButtonLink';
import { Card } from '@/shared/ui/Card';
import { placementAttemptPath } from './placement-state';
import { useOpenPlacementAttempt } from './queries';

/** Aviso del Inicio cuando hay un examen de nivel a medias: lleva a seguir donde se dejó. */
export function ContinuePlacementCard() {
  const attemptId = useOpenPlacementAttempt();
  if (!attemptId) return null;
  return (
    <Card
      role="region"
      aria-labelledby="continue-placement-title"
      className="@container flex flex-col gap-3 border-primary/50 motion-safe:animate-pop"
    >
      <div className="flex flex-col gap-3 @md:flex-row @md:items-center @md:justify-between">
        <div className="flex items-center gap-3">
          <span aria-hidden="true" className="text-4xl">
            📝
          </span>
          <div className="flex flex-col gap-1">
            <h2 id="continue-placement-title" className="text-xl font-extrabold">
              Tienes un examen de nivel de inglés a medias
            </h2>
            <p className="text-muted">Tus respuestas están guardadas: sigue donde lo dejaste.</p>
          </div>
        </div>
        <ButtonLink to={placementAttemptPath(attemptId)} className="w-full @md:w-auto">
          Continuar el examen
        </ButtonLink>
      </div>
    </Card>
  );
}
