import { LEVEL_SETTINGS_PATH, unlockLevelFor, unlockText } from '@/shared/level';
import { ButtonLink } from './ButtonLink';
import { Card } from './Card';

type LevelStateBadgeProps = {
  /** Estado del contenido frente al nivel de inglés del usuario. */
  state: 'available' | 'challenge' | 'locked';
  /**
   * Nivel de inglés del contenido. Si está `locked`, se desbloquea con el anterior (cuando el
   * usuario llega a ese nivel, el contenido pasa a ser su reto), igual que `requiredLevel` del 403.
   */
  level: string;
  className?: string;
};

/**
 * Etiqueta del estado de un contenido según el nivel de inglés del usuario: "🔥 Reto" para el
 * nivel siguiente y "🔒 Se desbloquea al llegar a B1" (contenido B2) para lo que está más arriba. En `available`
 * no muestra nada. El emoji es decorativo: el texto lo dice todo.
 */
export function LevelStateBadge({ state, level, className = '' }: LevelStateBadgeProps) {
  if (state === 'available') return null;
  if (state === 'challenge') {
    return (
      <span
        className={`inline-flex items-center gap-1 rounded-full bg-streak-strong px-2 py-0.5 text-xs font-extrabold text-on-primary ${className}`}
      >
        <span aria-hidden="true">🔥</span>
        Reto
      </span>
    );
  }
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border-2 border-border bg-background px-2 py-0.5 text-xs font-bold text-foreground ${className}`}
    >
      <span aria-hidden="true">🔒</span>
      {unlockText(unlockLevelFor(level))}
    </span>
  );
}

type LevelLockedCardProps = {
  /**
   * Nivel de inglés del usuario con el que se desbloquea: `requiredLevel` del 403 o, sin él,
   * `unlockLevelFor(nivel del contenido)`.
   */
  level: string | null;
  /** Enlace para volver a la lista (p. ej. `/dialogues`). */
  backTo: string;
  backLabel: string;
  /** Etiqueta del título: `h1` cuando el candado es toda la página (p. ej. una lección). */
  titleAs?: 'p' | 'h1';
};

/**
 * Pantalla de candado de un contenido por encima del nivel de inglés del usuario, con
 * "Ver mi nivel" (Ajustes) y la vuelta a la lista.
 */
export function LevelLockedCard({
  level,
  backTo,
  backLabel,
  titleAs: Title = 'p',
}: LevelLockedCardProps) {
  return (
    <Card role="alert" className="flex flex-col items-center gap-4 text-center">
      <span aria-hidden="true" className="text-5xl">
        🔒
      </span>
      <Title className="text-xl font-extrabold">{unlockText(level)}</Title>
      <p className="text-muted">
        Está por encima de tu nivel de inglés. Sube de nivel o haz el examen de nivel para abrirlo.
      </p>
      <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
        <ButtonLink to={backTo} variant="secondary">
          {backLabel}
        </ButtonLink>
        <ButtonLink to={LEVEL_SETTINGS_PATH}>Ver mi nivel</ButtonLink>
      </div>
    </Card>
  );
}
