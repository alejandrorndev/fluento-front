import { useId, useState } from 'react';
import { useSession } from '@/features/auth/queries';
import { Button } from '@/shared/ui/Button';
import { ButtonLink } from '@/shared/ui/ButtonLink';
import { Card } from '@/shared/ui/Card';
import { PLACEMENT_PATH } from '@/shared/level';
import type { MeDto } from './api';
import { isChoosableLevel, LEVEL_WELCOME_ID } from './levels';
import { LevelPicker } from './LevelPicker';
import { useUpdateLevel } from './queries';

type LevelWelcomeProps = {
  /**
   * `card` (por defecto): tarjeta con su título, en el Inicio y en Estudiar.
   * `dialog`: solo el contenido, dentro de un diálogo que ya pone el título (`LevelGate`).
   */
  variant?: 'card' | 'dialog';
  /** Tras guardar un nivel o al ir al examen (el `LevelGate` cierra su diálogo). */
  onDone?: () => void;
};

/**
 * Bienvenida de nivel, mientras el usuario no lo haya elegido. Tres caminos: empezar desde cero
 * (A1), hacer el examen o elegir el nivel. A quien conserva un nivel por las palabras que ya
 * estudió (nivel por defecto distinto de A1) le ofrece hacer el examen o seguir en ese nivel.
 */
export function LevelWelcome({ variant = 'card', onDone }: LevelWelcomeProps) {
  const update = useUpdateLevel();
  const user: MeDto | null = useSession().user;
  const [picking, setPicking] = useState(false);
  const pickerId = useId();
  const titleId = `${LEVEL_WELCOME_ID}-titulo`;

  const current = user?.cefrLevel ?? 'A1';
  const kept =
    (user?.levelSource ?? 'default') === 'default' && current !== 'A1' && isChoosableLevel(current)
      ? current
      : null;

  const save = (level: Parameters<typeof update.mutate>[0]) =>
    update.mutate(level, { onSuccess: () => onDone?.() });

  const body = (
    <>
      <p className="text-sm font-semibold text-muted sm:text-base">
        {kept
          ? `Tu nivel de inglés actual es ${kept} por las palabras que ya estudiaste: ¿hacer el examen o seguir en ${kept}?`
          : 'Elige cómo empezar. Podrás cambiarlo cuando quieras.'}
      </p>
      <div className="grid gap-2 sm:grid-cols-3 sm:gap-3">
        {kept ? (
          <Button variant="secondary" disabled={update.isPending} onClick={() => save(kept)}>
            Seguir en {kept}
          </Button>
        ) : (
          <Button variant="secondary" disabled={update.isPending} onClick={() => save('A1')}>
            Empezar desde cero (A1)
          </Button>
        )}
        <ButtonLink to={PLACEMENT_PATH} onClick={() => onDone?.()}>
          Hacer el examen (≈10 min)
        </ButtonLink>
        <Button
          variant="secondary"
          aria-expanded={picking}
          aria-controls={pickerId}
          onClick={() => setPicking((open) => !open)}
        >
          {kept ? 'Elegir otro nivel' : 'Elegir mi nivel'}
        </Button>
      </div>
      {update.error && !picking && (
        <p
          role="alert"
          className="rounded-2xl border-2 border-error/50 bg-error/10 p-3 font-semibold text-error"
        >
          {update.error.message}
        </p>
      )}
      <div id={pickerId} hidden={!picking}>
        {picking && (
          <LevelPicker
            initial={null}
            onSubmit={save}
            isPending={update.isPending}
            error={update.error}
            submitLabel={(level) => `Empezar con ${level}`}
          />
        )}
      </div>
    </>
  );

  if (variant === 'dialog') return <div className="flex flex-col gap-4">{body}</div>;

  return (
    <Card
      id={LEVEL_WELCOME_ID}
      role="region"
      aria-labelledby={titleId}
      // Destino del enlace "Elegir nivel" de la tarjeta "Hoy": recibe el foco al saltar.
      tabIndex={-1}
      className="flex scroll-mt-6 flex-col gap-3 p-4 outline-none sm:gap-4 sm:p-6 border-primary bg-gradient-to-br from-primary/10 to-surface motion-safe:animate-pop"
    >
      <div className="flex items-center gap-3">
        <span aria-hidden="true" className="text-3xl sm:text-5xl">
          🧭
        </span>
        <h2 id={titleId} className="text-xl font-extrabold sm:text-2xl">
          ¿Cuál es tu nivel de inglés?
        </h2>
      </div>
      {body}
    </Card>
  );
}
