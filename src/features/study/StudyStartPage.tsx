import { Card } from '@/shared/ui/Card';
import { StudyErrorCode } from './api';
import { useStartSession } from './queries';
import { StudyLauncher } from './StudyLauncher';
import { UpToDate } from './UpToDate';

/** `/study`: elige tema y empieza una sesión nueva, o retoma la que estaba abierta. */
export function StudyStartPage() {
  const start = useStartSession();
  // Sin tema y sin nada que estudiar: al día. Con tema, el aviso va junto al selector.
  const upToDate =
    start.error?.code === StudyErrorCode.NothingToStudy && start.variables?.topicId === undefined;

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
          <StudyLauncher start={start} startLabel="Empezar sesión" />
        </Card>
      )}
    </section>
  );
}
