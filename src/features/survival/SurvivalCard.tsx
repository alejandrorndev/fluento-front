import { Button } from '@/shared/ui/Button';
import { ButtonLink } from '@/shared/ui/ButtonLink';
import { Card } from '@/shared/ui/Card';
import { Skeleton } from '@/shared/ui/Skeleton';
import { useSurvivalStatus } from './queries';
import { RecordText } from './RecordText';
import { SurvivalLocked } from './SurvivalLocked';

/** Tarjeta del panel: récord y "Jugar", o el progreso hasta desbloquear el modo. */
export function SurvivalCard() {
  const status = useSurvivalStatus();

  return (
    <Card className="@container flex flex-col gap-4 border-error/40">
      <section aria-labelledby="survival-card-title" className="flex flex-col gap-4">
        <h2 id="survival-card-title" className="text-2xl font-extrabold">
          Supervivencia <span aria-hidden="true">❤️</span>
        </h2>
        {status.isPending ? (
          <div aria-busy="true">
            <span className="sr-only">Cargando Supervivencia…</span>
            <Skeleton className="h-16 w-full" />
          </div>
        ) : status.error ? (
          <div role="alert" className="flex flex-wrap items-center justify-between gap-3">
            <p className="font-semibold text-error">{status.error.message}</p>
            <Button variant="secondary" onClick={() => void status.refetch()}>
              Reintentar
            </Button>
          </div>
        ) : status.data.unlocked ? (
          <div className="flex flex-col items-center gap-3 text-center @sm:flex-row @sm:text-left">
            <p className="flex-1 font-semibold text-muted">
              <RecordText bestScore={status.data.bestScore} />
            </p>
            {status.data.openRunId ? (
              <ButtonLink
                to={`/survival/${status.data.openRunId}`}
                className="w-full text-lg @sm:w-auto"
              >
                Continuar partida
              </ButtonLink>
            ) : (
              <ButtonLink to="/survival" className="w-full text-lg @sm:w-auto">
                Jugar
              </ButtonLink>
            )}
          </div>
        ) : (
          <SurvivalLocked
            startedWords={status.data.startedWords}
            requiredWords={status.data.requiredWords}
          />
        )}
      </section>
    </Card>
  );
}
