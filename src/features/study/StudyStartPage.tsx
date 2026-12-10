import { Button } from '@/shared/ui/Button';
import { Card } from '@/shared/ui/Card';
import { ErrorState } from '@/shared/ui/ErrorState';
import { StudyErrorCode } from './api';
import { useStartSession } from './queries';
import { UpToDate } from './UpToDate';

/** `/study`: empieza una sesión nueva o retoma la que estaba abierta. */
export function StudyStartPage() {
  const start = useStartSession();
  const upToDate = start.error?.code === StudyErrorCode.NothingToStudy;

  return (
    <section className="flex flex-col gap-6">
      <h1 className="text-3xl font-extrabold text-primary">Estudiar</h1>
      {upToDate ? (
        <UpToDate />
      ) : (
        <Card className="flex flex-col items-center gap-4 text-center">
          <span aria-hidden="true" className="text-6xl motion-safe:animate-pop">
            🚀
          </span>
          <p className="text-xl font-bold">¿Listo para practicar?</p>
          <p className="text-muted">
            Repasa las palabras que te tocan hoy y conoce algunas nuevas. Si dejaste una sesión a
            medias, la retomas donde ibas.
          </p>
          <Button
            onClick={() => start.mutate()}
            disabled={start.isPending}
            className="w-full text-lg sm:w-auto"
          >
            {start.isPending ? 'Preparando…' : 'Empezar sesión'}
          </Button>
        </Card>
      )}
      {start.error && !upToDate && (
        <ErrorState message={start.error.message} onRetry={() => start.mutate()} />
      )}
    </section>
  );
}
