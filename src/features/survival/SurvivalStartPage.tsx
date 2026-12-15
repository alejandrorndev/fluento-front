import { AnswerErrorAlert } from '@/features/study/parts';
import { Button } from '@/shared/ui/Button';
import { ButtonLink } from '@/shared/ui/ButtonLink';
import { Card } from '@/shared/ui/Card';
import { ErrorState } from '@/shared/ui/ErrorState';
import { Skeleton } from '@/shared/ui/Skeleton';
import { SurvivalErrorCode, type SurvivalStatusDto } from './api';
import { useStartSurvivalRun, useSurvivalStatus } from './queries';
import { RecordText } from './RecordText';
import { SurvivalLocked } from './SurvivalLocked';

/** `/survival`: reglas, récord y "Empezar" (o "Continuar partida" si hay una abierta). */
export function SurvivalStartPage() {
  const status = useSurvivalStatus();
  const isRetrying = status.error !== null && status.isFetching;

  let content;
  if (status.isPending || isRetrying) {
    content = (
      <div aria-busy="true">
        <span className="sr-only">Cargando…</span>
        <Skeleton className="h-64 w-full" />
      </div>
    );
  } else if (status.error) {
    content = <ErrorState message={status.error.message} onRetry={() => void status.refetch()} />;
  } else if (!status.data.unlocked) {
    content = (
      <Card className="flex flex-col gap-4">
        <p className="text-muted">
          Supervivencia usa las palabras que ya empezaste. Sigue estudiando para jugar.
        </p>
        <SurvivalLocked
          startedWords={status.data.startedWords}
          requiredWords={status.data.requiredWords}
        />
      </Card>
    );
  } else {
    content = <StartRun status={status.data} />;
  }

  return (
    <section className="mx-auto flex w-full max-w-180 flex-col gap-6">
      <h1 className="text-3xl font-extrabold text-primary">Supervivencia</h1>
      {content}
    </section>
  );
}

function StartRun({ status }: { status: SurvivalStatusDto }) {
  const start = useStartSurvivalRun();
  // Si el back dice que está bloqueado, el estado se vuelve a pedir y muestra el bloqueo.
  const error = start.error?.code === SurvivalErrorCode.Locked ? null : start.error;
  const begin = () => start.mutate();

  return (
    <Card className="flex flex-col items-center gap-4 text-center">
      <span aria-hidden="true" className="text-6xl motion-safe:animate-pop">
        ❤️
      </span>
      <p className="text-xl font-bold">
        Tienes 5 vidas. Cada error cuesta una. ¿Hasta dónde llegas?
      </p>
      <p className="text-muted">
        Practica con las palabras que ya empezaste. Cada acierto suma puntos y no cambia tus
        repasos.
      </p>
      <p className="font-semibold text-muted">
        <RecordText bestScore={status.bestScore} />
      </p>
      {error && <AnswerErrorAlert error={error} onRetry={begin} />}
      {status.openRunId ? (
        <ButtonLink to={`/survival/${status.openRunId}`} className="w-full text-lg sm:w-auto">
          Continuar partida
        </ButtonLink>
      ) : (
        <Button onClick={begin} disabled={start.isPending} className="w-full text-lg sm:w-auto">
          {start.isPending ? 'Preparando…' : 'Empezar'}
        </Button>
      )}
    </Card>
  );
}
