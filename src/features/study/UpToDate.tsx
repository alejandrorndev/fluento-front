import { ButtonLink } from '@/shared/ui/ButtonLink';
import { Card } from '@/shared/ui/Card';
import { LearnMore } from './LearnMore';

type UpToDateProps = {
  /** Palabras nunca vistas, del panel; sin dato se ofrece la sesión extra igual. */
  unseenWords?: number;
};

/** Sin repasos ni palabras nuevas para hoy (`NOTHING_TO_STUDY`): ofrece seguir con una sesión extra. */
export function UpToDate({ unseenWords }: UpToDateProps) {
  return (
    <Card className="flex flex-col items-center gap-4 text-center motion-safe:animate-pop">
      <span aria-hidden="true" className="text-6xl">
        🏆
      </span>
      <h2 className="text-2xl font-extrabold text-success-strong">¡Estás al día!</h2>
      <p className="text-muted">No tienes repasos pendientes ni palabras nuevas por hoy.</p>
      <LearnMore unseenWords={unseenWords} />
      <ButtonLink to="/vocabulary" variant="secondary">
        Mi vocabulario
      </ButtonLink>
    </Card>
  );
}
