import { useDashboard } from '@/features/dashboard/queries';
import { Card } from '@/shared/ui/Card';
import { Skeleton } from '@/shared/ui/Skeleton';
import { nothingToStudyReason } from './api';
import { ChallengeLauncher } from './ChallengeLauncher';
import { useStartSession } from './queries';
import { StudyLauncher } from './StudyLauncher';
import { UpToDate } from './UpToDate';

/**
 * `/study`: elige tema y empieza una sesión nueva, o retoma la que estaba abierta.
 * Sin nivel elegido no bloquea: la bienvenida la abre `LevelGate` en un diálogo una vez por sesión
 * del navegador y, mientras tanto, se estudia en el nivel actual (A1 por defecto). Si el panel no
 * carga, deja estudiar igual: el back no exige el nivel para empezar.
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
      ) : (
        <StartStudy
          unseenWords={dashboard.data?.today.unseenWords}
          currentLevel={dashboard.data?.user.cefrLevel}
        />
      )}
    </section>
  );
}

function StartStudy({
  unseenWords,
  currentLevel,
}: {
  unseenWords?: number;
  currentLevel?: string;
}) {
  const start = useStartSession();
  // Sin tema y sin nada que estudiar: al día (según el motivo). Con tema, el aviso va junto al selector.
  const reason = start.variables?.topicId === undefined ? nothingToStudyReason(start.error) : null;

  if (reason !== null) {
    return <UpToDate unseenWords={unseenWords} reason={reason} currentLevel={currentLevel} />;
  }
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
      <ChallengeLauncher currentLevel={currentLevel} className="border-t-2 border-border pt-4" />
    </Card>
  );
}
