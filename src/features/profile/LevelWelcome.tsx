import { Card } from '@/shared/ui/Card';
import { LEVEL_WELCOME_ID } from './levels';
import { LevelPicker } from './LevelPicker';
import { useUpdateLevel } from './queries';

/** Primera vez: tarjeta de bienvenida para elegir el nivel antes de estudiar. */
export function LevelWelcome() {
  const update = useUpdateLevel();
  const titleId = `${LEVEL_WELCOME_ID}-titulo`;
  return (
    <Card
      id={LEVEL_WELCOME_ID}
      role="region"
      aria-labelledby={titleId}
      // Destino del enlace "Elegir nivel" de la tarjeta "Hoy": recibe el foco al saltar.
      tabIndex={-1}
      className="flex scroll-mt-6 flex-col outline-none gap-4 border-primary bg-gradient-to-br from-primary/10 to-surface motion-safe:animate-pop"
    >
      <div className="flex items-center gap-3">
        <span aria-hidden="true" className="text-5xl">
          🧭
        </span>
        <div className="flex flex-col gap-1">
          <h2 id={titleId} className="text-2xl font-extrabold">
            ¿Cuál es tu nivel de inglés?
          </h2>
          <p className="font-semibold text-muted">
            Elige uno para empezar. Podrás cambiarlo cuando quieras.
          </p>
        </div>
      </div>
      <LevelPicker
        initial={null}
        onSubmit={(level) => update.mutate(level)}
        isPending={update.isPending}
        error={update.error}
        submitLabel={(level) => `Empezar con ${level}`}
      />
    </Card>
  );
}
