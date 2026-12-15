import type { AchievementItemDto } from './api';
import { achievementLabel, formatUnlockedDate, visibleProgress } from './labels';

/**
 * Tarjeta de un logro en la cuadrícula. Desbloqueado: a color, con borde y franja dorados y la
 * fecha. Bloqueado: ícono en gris con candado y, si se mide por cantidad, su barra de avance.
 * El nombre accesible resume el estado ("Coleccionista II, bloqueado, 34 de 50").
 */
export function AchievementCard({ item }: { item: AchievementItemDto }) {
  const unlocked = item.unlockedAt !== null;
  const progress = visibleProgress(item);
  const percent = progress ? Math.round((progress.current / progress.target) * 100) : 0;

  return (
    <article
      aria-label={achievementLabel(item)}
      className={`relative flex h-full flex-col items-center gap-2 overflow-hidden rounded-3xl border-2 px-3 pt-5 pb-4 text-center sm:px-4 ${
        unlocked ? 'border-gold-fill bg-gold-fill/10 shadow-sm' : 'border-border bg-surface'
      }`}
    >
      {unlocked && (
        <div aria-hidden="true" className="absolute inset-x-0 top-0 h-1.5 bg-brand-warm" />
      )}
      <span aria-hidden="true" className="relative">
        <span
          className={`flex size-16 items-center justify-center rounded-full text-4xl ${
            unlocked
              ? 'bg-surface shadow-[0_3px_0_0_rgb(0_0_0/0.12)] ring-4 ring-gold-fill/70'
              : 'bg-background opacity-55 grayscale'
          }`}
        >
          {item.icon}
        </span>
        {!unlocked && (
          <span className="absolute -right-1 -bottom-1 flex size-7 items-center justify-center rounded-full border-2 border-border bg-surface text-sm">
            🔒
          </span>
        )}
      </span>
      <h2
        className={`text-base leading-tight font-extrabold break-words ${
          unlocked ? 'text-foreground' : 'text-muted'
        }`}
      >
        {item.name}
      </h2>
      <p className="text-sm leading-snug text-muted">{item.description}</p>
      <div className="mt-auto flex w-full flex-col gap-1.5 pt-1">
        {unlocked && item.unlockedAt ? (
          <p className="text-xs font-extrabold text-gold">
            Desbloqueado el {formatUnlockedDate(item.unlockedAt)}
          </p>
        ) : progress ? (
          <>
            <div
              role="progressbar"
              aria-label={`Progreso de ${item.name}`}
              aria-valuemin={0}
              aria-valuemax={progress.target}
              aria-valuenow={progress.current}
              aria-valuetext={`${progress.current} de ${progress.target}`}
              className="h-2.5 overflow-hidden rounded-full bg-border"
            >
              <div
                className="h-full rounded-full bg-brand-cool transition-[width] duration-700 motion-reduce:transition-none"
                style={{ width: `${percent}%` }}
              />
            </div>
            <p aria-hidden="true" className="text-xs font-bold text-muted">
              {progress.current}/{progress.target}
            </p>
          </>
        ) : (
          <p className="text-xs font-bold text-muted">Bloqueado</p>
        )}
      </div>
    </article>
  );
}
