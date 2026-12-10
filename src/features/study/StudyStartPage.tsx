import { useDashboard } from '@/features/dashboard/queries';
import { LevelWelcome } from '@/features/profile/LevelWelcome';
import { Card } from '@/shared/ui/Card';
import { Skeleton } from '@/shared/ui/Skeleton';
import { StudyErrorCode } from './api';
import { useStartSession } from './queries';
import { StudyLauncher } from './StudyLauncher';
import { UpToDate } from './UpToDate';

/**
 * `/study`: elige tema y empieza una sesión nueva, o retoma la que estaba abierta.
 * Sin nivel elegido pide primero el nivel (como el panel). Si el panel no carga, deja estudiar:
 * el nivel es una preferencia y el back no lo exige para empezar.
 */
export function StudyStartPage() {
  const dashboard = useDashboard();

  return (
    <section className="mx-auto flex w-full max-w-180 flex-col gap-6">
      <h1 className="text-3xl font-extrabold text-primary">Estudiar</h1>
      {dashboard.isPending ? (
        <div aria-busy="true">
          <span className="sr-only">Cargando…</span>
          <Skeleton className="h-64 w-full" />
        </div>
      ) : dashboard.data?.user.levelChosen === false ? (
        <LevelWelcome />
      ) : (
        <StartStudy unseenWords={dashboard.data?.today.unseenWords} />
      )}
    </section>
  );
}

function StartStudy({ unseenWords }: { unseenWords?: number }) {
  const start = useStartSession();
  // Sin tema y sin nada que estudiar: al día. Con tema, el aviso va junto al selector.
  const upToDate =
    start.error?.code === StudyErrorCode.NothingToStudy && start.variables?.topicId === undefined;

  if (upToDate) return <UpToDate unseenWords={unseenWords} />;
  return (
    <Card className="flex flex-col items-center gap-4 text-center">
      <span aria-hidden="true" className="text-6xl motion-safe:animate-pop">
        🚀
      </span>
      <p className="text-xl font-bold">¿Listo para practicar?</p>
      <p className="text-muted">
        Repasa las palabras que te tocan hoy y conoce algunas nuevas. Si dejaste una sesión a
        medias, la retomas donde ibas.
      </p>
      <StudyLauncher start={start} startLabel="Empezar sesión" />
    </Card>
  );
}
