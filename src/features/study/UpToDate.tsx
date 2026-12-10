import { ButtonLink } from '@/shared/ui/ButtonLink';
import { Card } from '@/shared/ui/Card';

/** Sin repasos ni palabras nuevas para hoy (`NOTHING_TO_STUDY`). */
export function UpToDate() {
  return (
    <Card className="flex flex-col items-center gap-4 text-center motion-safe:animate-pop">
      <span aria-hidden="true" className="text-6xl">
        🏆
      </span>
      <h2 className="text-2xl font-extrabold text-success">¡Estás al día!</h2>
      <p className="text-muted">
        No tienes repasos pendientes ni palabras nuevas por hoy. Vuelve mañana para seguir.
      </p>
      <ButtonLink to="/vocabulary" variant="secondary">
        Mi vocabulario
      </ButtonLink>
    </Card>
  );
}
